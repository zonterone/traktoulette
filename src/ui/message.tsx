import type { ReactNode } from "react";

type Props = { title: string; text: string; action?: ReactNode };

export const Message = ({ title, text, action }: Props) => (
  <div
    role="status"
    className="flex flex-none items-center justify-between gap-4 border-bs-2 border-fore px-5 py-3"
  >
    <div className="flex flex-col gap-0.5">
      <p className="text-lead leading-[1.3] font-semibold">{title}</p>
      <p className="text-ui leading-[1.3]">{text}</p>
    </div>
    {action}
  </div>
);
