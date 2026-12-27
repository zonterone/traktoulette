import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, vi } from "vitest";

const server = setupServer();

beforeAll(() => {
  window.scrollTo = () => {};
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  server.resetHandlers();
  localStorage.clear();
});

afterAll(() => server.close());
