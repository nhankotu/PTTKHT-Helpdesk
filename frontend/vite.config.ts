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
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              priority: 35,
            },
            {
              name: "vendor-data",
              test: /node_modules[\\/](@tanstack|axios|zod|react-hook-form|@hookform)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-antd-icons",
              test: /node_modules[\\/]@ant-design[\\/]icons/,
              priority: 25,
            },
            {
              name: "vendor-antd-rc",
              test: /node_modules[\\/](@rc-component|rc-|@ant-design[\\/]cssinjs|@ant-design[\\/]fast-color|@ant-design[\\/]colors|@emotion|stylis|dayjs)/,
              priority: 20,
            },
            {
              name: "vendor-antd-heavy",
              test: /node_modules[\\/]antd[\\/]es[\\/](table|form|select|date-picker|modal|drawer|upload|descriptions)[\\/]/,
              priority: 18,
            },
            {
              name: "vendor-antd",
              test: /node_modules[\\/]antd[\\/]/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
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
