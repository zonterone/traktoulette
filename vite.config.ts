import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { serviceWorker } from "./worker-plugin.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "https://roulette.example.org" } },
    setupFiles: "./src/test/setup.ts",
  },
});
