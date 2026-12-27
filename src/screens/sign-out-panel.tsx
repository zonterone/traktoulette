import { Cell } from "../ui/cell";
import { Panel } from "../ui/panel";

type Props = { onSignOut: () => void; onCancel: () => void };

export const SignOutPanel = ({ onSignOut, onCancel }: Props) => (
  <Panel title="Sign out?" onCancel={onCancel}>
    <p className="px-5 pbe-5 text-ui leading-[1.4]">Ratings not sent yet will be lost.</p>
    <Cell kind="action" isPush label="Sign out" onClick={onSignOut} />
  </Panel>
);
