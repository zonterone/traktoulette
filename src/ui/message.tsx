import type { ReactNode } from "react";

type Props = { title: string; text: string; timeLeft?: number; action?: ReactNode };

export const Message = ({ title, text, timeLeft, action }: Props) => (
  <div
    role="status"
    className="relative flex flex-none items-center justify-between gap-4 border-bs-2 border-fore px-5 py-3"
  >
    {timeLeft !== undefined && (
      <div
        aria-hidden="true"
        className="absolute inset-s-0 -inset-bs-0.5 block-1.5 bg-signal duration-1000 ease-linear motion-safe:transition-[inline-size]"
        style={{ inlineSize: `${timeLeft * 100}%` }}
      />
    )}
    <div className="flex flex-col gap-0.5">
      <p className="text-lead leading-[1.3] font-semibold">{title}</p>
      <p aria-live={timeLeft === undefined ? undefined : "off"} className="text-ui leading-[1.3]">{text}</p>
    </div>
    {action}
  </div>
);
