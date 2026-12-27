import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"button">, "className"> & { kind?: "spin" | "again" | "long" };

export const SpinButton = ({ kind = "spin", ...props }: Props) => (
  <button
    type="button"
    data-kind={kind}
    {...props}
    className="block-31 inline-full flex-none bg-action font-display text-spin leading-none whitespace-nowrap text-ground uppercase disabled:bg-panel disabled:text-muted data-[kind=again]:block-[118px] data-[kind=again]:text-title data-[kind=long]:text-title"
  />
);
