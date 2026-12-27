import { useId } from "react";
import type { Movie } from "../movie";
import { Cell } from "../ui/cell";
import { TextAction } from "../ui/text-action";

type Props = { movie: Movie; onAnswer: (watchedAt: string) => void; onCancel: () => void };

// Midnight UTC would read as the day before anywhere west of Greenwich.
const noon = (date: string) => `${date}T12:00:00.000Z`;

const focus = (panel: HTMLDivElement | null) => panel?.focus();

export const WhenPanel = ({ movie: { released }, onAnswer, onCancel }: Props) => {
  const title = useId();

  return (
    <div
      ref={focus}
      role="dialog"
      aria-labelledby={title}
      tabIndex={-1}
      className="absolute inset-x-0 inset-be-0 border-bs-2 border-signal bg-ground"
    >
      <div className="flex items-center justify-between px-5 py-3">
        <h2 id={title} className="font-display text-heading leading-none uppercase">When watched?</h2>
        <TextAction label="Cancel" onClick={onCancel} />
      </div>
      <p className="flex block-[74px] items-center px-5 pbe-3 text-ui leading-[1.4]">
        {released !== null && `Earlier is saved as the release date, ${released.slice(0, 4)}.`}
      </p>
      <div className="grid auto-cols-fr grid-flow-col gap-0.5">
        <Cell kind="score" isPush label="Now" onClick={() => onAnswer(new Date().toISOString())} />
        {released !== null && (
          <Cell kind="score" isPush label="Earlier" onClick={() => onAnswer(noon(released))} />
        )}
      </div>
    </div>
  );
};
