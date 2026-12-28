import { Check } from "./check";

type Props = {
  label: string;
  kind?: "option" | "action" | "score";
  isOn?: boolean;
  isPush?: boolean;
  isWaiting?: boolean;
  isSent?: boolean;
  isLocked?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

export const Cell = ({
  label,
  kind = "option",
  isOn = false,
  isPush = false,
  isWaiting = false,
  isSent = false,
  isLocked = false,
  disabled = false,
  onClick,
}: Props) => (
  <button
    type="button"
    disabled={disabled}
    aria-pressed={isPush ? undefined : isOn || isSent || isWaiting}
    aria-disabled={isLocked ? true : undefined}
    aria-description={isWaiting ? "Not on Trakt yet" : undefined}
    data-kind={kind}
    data-on={isOn || isSent}
    data-waiting={isWaiting}
    onClick={isLocked ? undefined : onClick}
    className="block-12 inline-full flex-none bg-panel px-3 text-ui leading-none font-semibold whitespace-nowrap disabled:text-muted aria-disabled:cursor-default data-[kind=action]:block-[58px] data-[kind=action]:px-2 data-[kind=score]:block-[58px] data-[kind=score]:px-2 data-[kind=score]:font-display data-[kind=score]:text-heading data-[kind=score]:font-normal data-[kind=score]:uppercase data-[on=true]:bg-signal data-[on=true]:text-ground data-[waiting=true]:border-2 data-[waiting=true]:border-dashed data-[waiting=true]:border-signal"
  >
    {isSent && <Check className="me-[7px] inline align-[-2px]" />}
    {label}
  </button>
);
