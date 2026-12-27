import { vi } from "vitest";

const media = (isReduced: boolean) => (query: string) =>
  Object.assign(new EventTarget(), {
    matches: isReduced && query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
  });

export const reduceMotion = () => {
  window.matchMedia = media(true);
};

export const allowMotion = () => vi.stubGlobal("matchMedia", media(false));
