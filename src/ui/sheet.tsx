import type { ReactNode } from "react";

export const Sheet = ({ children }: { children: ReactNode }) => (
  <div data-sheet className="absolute inset-x-0 inset-be-0 z-10 flex max-block-[58%] flex-col border-bs-2 border-signal bg-ground motion-safe:animate-rise">
    {children}
  </div>
);
