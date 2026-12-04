import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const allowedHosts = [
  ".ngrok-free.app",
  ".ngrok-free.dev",
  ".ngrok.io",
  "localhost",
];

const proxy = {
  "/api": { target: "http://127.0.0.1:8080", changeOrigin: true },
  "/swagger-ui": { target: "http://127.0.0.1:8080", changeOrigin: true },
  "/swagger-ui.html": { target: "http://127.0.0.1:8080", changeOrigin: true },
  "/v3/api-docs": { target: "http://127.0.0.1:8080", changeOrigin: true },
  "/actuator": { target: "http://127.0.0.1:8080", changeOrigin: true },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts,
    proxy,
  },
  preview: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts,
    proxy,
  },
});
