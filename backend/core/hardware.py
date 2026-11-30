"""Hardware detection and operating-profile recommendation. Never assumes a GPU."""
from __future__ import annotations
import platform, shutil, subprocess
import psutil
from backend.core import config

def _gpus() -> list[dict]:
    exe = shutil.which("nvidia-smi")
    if not exe:
        return []
    try:
        out = subprocess.run([exe, "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=5).stdout
        gpus = []
        for line in out.strip().splitlines():
            name, mem = [x.strip() for x in line.split(",")]
            gpus.append({"name": name, "vram_mb": int(mem), "vendor": "nvidia"})
        return gpus
    except Exception:
        return []

def recommend_profile(ram_gb: float, vram_mb: int) -> str:
    if ram_gb >= 32 and vram_mb >= 8000:
        return "performance"
    if ram_gb >= 12:
        return "balanced"
    return "light"

def snapshot() -> dict:
    config.ensure_dirs()
    vm = psutil.virtual_memory()
    disk = shutil.disk_usage(config.home_dir())
    gpus = _gpus()
    ram_gb = vm.total / 1024**3
    return {
        "os": f"{platform.system()} {platform.release()}",
        "cpu": {"name": platform.processor() or platform.machine(),
                "cores_physical": psutil.cpu_count(logical=False) or 1,
                "cores_logical": psutil.cpu_count() or 1,
                "usage_percent": psutil.cpu_percent(interval=0.1)},
        "ram": {"total_gb": round(ram_gb, 2), "used_percent": vm.percent,
                "available_gb": round(vm.available / 1024**3, 2)},
        "gpus": gpus,
        "gpu_acceleration": bool(gpus),
        "disk": {"free_gb": round(disk.free / 1024**3, 1), "total_gb": round(disk.total / 1024**3, 1)},
        "recommended_profile": recommend_profile(ram_gb, max([g["vram_mb"] for g in gpus], default=0)),
        "tools": {t: bool(shutil.which(t)) for t in ("ffmpeg", "git", "node", "python3", "blender", "ollama")},
    }
