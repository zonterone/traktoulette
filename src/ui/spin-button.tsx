import type { ComponentProps } from "react";

export const SpinButton = (props: Omit<ComponentProps<"button">, "className">) => (
  <button
    type="button"
    {...props}
    className="block-31 inline-full flex-none bg-action font-display text-spin leading-none whitespace-nowrap text-ground uppercase disabled:bg-panel disabled:text-muted"
  />
);
