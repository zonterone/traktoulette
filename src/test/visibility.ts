import { act } from "@testing-library/react";
import { vi } from "vitest";

export const comeBackAfter = (time: number) => {
  const visibility = vi.spyOn(document, "visibilityState", "get");
  const show = (state: DocumentVisibilityState) => {
    visibility.mockReturnValue(state);
    act(() => void document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
  };
  show("hidden");
  vi.setSystemTime(Date.now() + time);
  show("visible");
};
