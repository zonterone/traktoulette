import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "https://roulette.example.org" } },
    setupFiles: "./src/test/setup.ts",
  },
});
