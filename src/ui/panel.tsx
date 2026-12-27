import { type ReactNode, useId } from "react";
import { TextAction } from "./text-action";

type Props = { title: string; onCancel: () => void; children: ReactNode };

const focus = (panel: HTMLDivElement | null) => panel?.focus();

export const Panel = ({ title, onCancel, children }: Props) => {
  const heading = useId();

  return (
    <div
      ref={focus}
      role="dialog"
      aria-labelledby={heading}
      tabIndex={-1}
      className="absolute inset-x-0 inset-be-0 border-bs-2 border-signal bg-ground"
    >
      <div className="flex items-center justify-between px-5 py-3">
        <h2 id={heading} className="font-display text-heading leading-none uppercase">{title}</h2>
        <TextAction label="Cancel" onClick={onCancel} />
      </div>
      {children}
    </div>
  );
};
