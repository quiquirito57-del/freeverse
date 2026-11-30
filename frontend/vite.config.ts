import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
const demo = process.env.VITE_DEMO === "1";
export default defineConfig({ plugins: [react(), ...(demo ? [viteSingleFile()] : [])], clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true } });
