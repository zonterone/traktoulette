import { createBrowserHistory } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { onTestFinished } from "vitest";
import { createApp } from "../app";

export const launch = (path: string) => {
  window.history.replaceState(null, "", path);
  const history = createBrowserHistory();
  const { unmount } = render(createApp(history));
  const close = () => {
    unmount();
    history.destroy();
  };
  onTestFinished(close);
  return { user: userEvent.setup(), close };
};
