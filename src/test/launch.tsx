import { createBrowserHistory, type RouterHistory } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { onTestFinished, vi } from "vitest";
import { createApp } from "../app";

export const launch = (path: string, ownHistory?: RouterHistory) => {
  window.history.replaceState(null, "", path);
  const assign = vi.fn<(url: string) => void>();
  const { location } = document;
  vi.stubGlobal(
    "location",
    new Proxy({}, { get: (_, key) => (key === "assign" ? assign : Reflect.get(location, key, location)) }),
  );
  const history = ownHistory ?? createBrowserHistory();
  const { unmount, container } = render(createApp(history));
  const close = () => {
    unmount();
    history.destroy();
  };
  onTestFinished(close);
  const left = () =>
    vi.waitFor(() => {
      const url = assign.mock.lastCall?.[0];
      if (url === undefined) throw new Error("the app has not opened another site");
      return new URL(url);
    });
  return { user: userEvent.setup(), container, close, left };
};
