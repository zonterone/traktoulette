import { Cell } from "../ui/cell";
import { Panel } from "../ui/panel";

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

type Props = { score: number | null; onPick: (score: number) => void; onCancel: () => void };

export const RatePanel = ({ score, onPick, onCancel }: Props) => (
  <Panel title="Your rating" onCancel={onCancel}>
    <div className="grid grid-cols-5 gap-0.5">
      {SCORES.map((option) => (
        <Cell
          key={option}
          kind="score"
          label={String(option)}
          isOn={option === score}
          onClick={() => onPick(option)}
        />
      ))}
    </div>
  </Panel>
);
