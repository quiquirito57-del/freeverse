"""AI provider contracts and the local Ollama adapter."""
from __future__ import annotations

import json
from abc import ABC, abstractmethod
from typing import AsyncIterator

import httpx

from backend.core import config


class ProviderUnavailable(RuntimeError):
    """A provider could not complete work; the task can be handed off."""


class ModelProvider(ABC):
    provider_id: str
    simulated = False

    @abstractmethod
    async def status(self) -> dict: ...

    @abstractmethod
    async def list_models(self) -> list[dict]: ...

    @abstractmethod
    async def chat_stream(self, model: str, messages: list[dict]) -> AsyncIterator[str]: ...


class OllamaProvider(ModelProvider):
    """Talks to an Ollama instance on this computer; it never downloads models."""

    provider_id = "ollama"

    def __init__(self, base_url: str | None = None):
        self.base_url = (base_url or config.OLLAMA_URL).rstrip("/")

    async def status(self) -> dict:
        try:
            async with httpx.AsyncClient(timeout=3) as client:
                response = await client.get(f"{self.base_url}/api/tags")
                response.raise_for_status()
            return {"provider": self.provider_id, "available": True, "configured": True,
                    "reason": "Ollama is running locally."}
        except (httpx.HTTPError, OSError) as exc:
            return {"provider": self.provider_id, "available": False, "configured": True,
                    "reason": f"Ollama is not reachable at {self.base_url}: {exc}"}

    async def list_models(self) -> list[dict]:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(f"{self.base_url}/api/tags")
            response.raise_for_status()
        return [{"name": m.get("name", ""), "size_bytes": int(m.get("size", 0))}
                for m in response.json().get("models", [])]

    async def capabilities(self, model: str) -> dict:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(f"{self.base_url}/api/show", json={"name": model})
            if response.status_code == 404:
                raise LookupError(f"Model not installed: {model}")
            response.raise_for_status()
        body = response.json()
        return {"model": model, "families": body.get("details", {}).get("families", []),
                "parameter_size": body.get("details", {}).get("parameter_size"),
                "quantization": body.get("details", {}).get("quantization_level"),
                "capabilities": body.get("capabilities", [])}

    async def chat_stream(self, model: str, messages: list[dict]) -> AsyncIterator[str]:
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=8)) as client:
                async with client.stream("POST", f"{self.base_url}/api/chat",
                                         json={"model": model, "messages": messages, "stream": True,
                                               "options": {"num_predict": 4096}}) as response:
                    if response.status_code == 404:
                        raise LookupError(f"Model not installed: {model}")
                    if response.status_code == 429:
                        raise ProviderUnavailable("Ollama is busy. Retry later or prepare a handoff packet.")
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if not line:
                            continue
                        try:
                            event = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        if event.get("error"):
                            raise ProviderUnavailable(str(event["error"]))
                        text = event.get("message", {}).get("content")
                        if text:
                            yield text
        except (httpx.ConnectError, httpx.TimeoutException) as exc:
            raise ProviderUnavailable(f"Local AI stopped responding: {exc}") from exc
        except httpx.HTTPStatusError as exc:
            raise ProviderUnavailable(f"Local AI returned HTTP {exc.response.status_code}.") from exc


def fits_hardware(size_bytes: int, available_gb: float) -> dict:
    """Conservative model fit estimate; actual memory use varies by model/runtime."""
    if size_bytes < 0:
        return {"compatible": False, "reason": "Model size must be positive."}
    required_gb = (size_bytes / 1024**3) * 1.35 + 1.0
    compatible = required_gb <= max(0, available_gb)
    return {"compatible": compatible, "estimated_required_gb": round(required_gb, 2),
            "available_gb": round(max(0, available_gb), 2),
            "reason": "Estimated to fit." if compatible else "Estimated to exceed available memory."}


class ProviderRegistry:
    def __init__(self):
        self._providers: dict[str, ModelProvider] = {"ollama": OllamaProvider()}

    def get(self, provider_id: str) -> ModelProvider:
        if provider_id not in self._providers:
            raise KeyError(provider_id)
        return self._providers[provider_id]

    def register(self, provider: ModelProvider) -> None:
        self._providers[provider.provider_id] = provider

    def all(self) -> list[ModelProvider]:
        return list(self._providers.values())


registry = ProviderRegistry()
