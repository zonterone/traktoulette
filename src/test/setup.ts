import { locks } from "node:worker_threads";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { reduceMotion } from "./motion";
import { server } from "./server";

beforeAll(() => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  Object.defineProperty(navigator, "locks", { value: locks });
  Object.defineProperty(globalThis, "caches", { value: { delete: async () => false }, configurable: true });
  // A spin shows its movie at once, except in the tests of the animation.
  reduceMotion();
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  server.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});

afterAll(() => server.close());
