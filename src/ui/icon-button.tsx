import type { ReactNode } from "react";

type Props = { label: string; onClick: () => void; children: ReactNode };

export const IconButton = ({ label, onClick, children }: Props) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="grid block-12 inline-12 flex-none place-items-center bg-ground"
  >
    {children}
  </button>
);
