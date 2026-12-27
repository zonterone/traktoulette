import type { ReactNode } from "react";

type Props = { label: string; title: string; onClick: () => void; children?: ReactNode };

export const Row = ({ label, title, onClick, children }: Props) => (
  <button
    type="button"
    onClick={onClick}
    className="flex block-21 inline-full flex-none items-center gap-3 border-bs-2 border-panel bg-ground px-5 text-start"
  >
    {children}
    <span className="flex-1 leading-[1.3]">
      <span className="block text-caption text-muted">{label}</span>{" "}
      <span className="block overflow-clip text-lead font-semibold text-ellipsis whitespace-nowrap">{title}</span>
    </span>
    <svg aria-hidden="true" className="flex-none" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M9 5l7 7-7 7" />
    </svg>
  </button>
);
