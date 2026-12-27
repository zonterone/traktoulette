import type { Movie } from "../movie";
import { Cell } from "../ui/cell";
import { Panel } from "../ui/panel";

type Props = { movie: Movie; onAnswer: (watchedAt: string) => void; onCancel: () => void };

// Midnight UTC would read as the day before anywhere west of Greenwich.
const noon = (date: string) => `${date}T12:00:00.000Z`;

export const WhenPanel = ({ movie: { released }, onAnswer, onCancel }: Props) => (
  <Panel title="When watched?" onCancel={onCancel}>
    <p className="flex block-[74px] items-center px-5 pbe-3 text-ui leading-[1.4]">
      {released !== null && `Earlier is saved as the release date, ${released.slice(0, 4)}.`}
    </p>
    <div className="grid auto-cols-fr grid-flow-col gap-0.5">
      <Cell kind="score" isPush label="Now" onClick={() => onAnswer(new Date().toISOString())} />
      {released !== null && (
        <Cell kind="score" isPush label="Earlier" onClick={() => onAnswer(noon(released))} />
      )}
    </div>
  </Panel>
);
