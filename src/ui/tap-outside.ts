import type { MouseEvent } from "react";

export const tapOutside =
  (close: () => void) =>
  ({ target }: MouseEvent) => {
    if (target instanceof Element && target.closest("button, [data-sheet]") === null) close();
  };
