import { type ReactNode, useId } from "react";
import { TextAction } from "./text-action";

type Props = { title: string; onCancel: () => void; children: ReactNode };

const focus = (panel: HTMLDivElement | null) => panel?.focus({ preventScroll: true });

export const Panel = ({ title, onCancel, children }: Props) => {
  const heading = useId();

  return (
    <div ref={focus} role="dialog" aria-labelledby={heading} tabIndex={-1}>
      <div className="flex items-center justify-between px-5 py-4.5">
        <h2 id={heading} className="font-display text-heading leading-none uppercase">{title}</h2>
        <TextAction label="Cancel" onClick={onCancel} />
      </div>
      {children}
    </div>
  );
};
