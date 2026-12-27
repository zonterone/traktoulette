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
    className="block-12 inline-full flex-none bg-panel px-3 text-ui leading-none font-semibold whitespace-nowrap disabled:text-muted aria-disabled:cursor-default data-[kind=action]:block-[58px] data-[kind=action]:px-2 data-[kind=score]:block-18 data-[kind=score]:px-2 data-[kind=score]:font-display data-[kind=score]:text-heading data-[kind=score]:font-normal data-[kind=score]:uppercase data-[on=true]:bg-signal data-[on=true]:text-ground data-[waiting=true]:border-2 data-[waiting=true]:border-dashed data-[waiting=true]:border-signal"
  >
    {isSent && (
      <svg aria-hidden="true" className="me-[7px] inline align-[-2px]" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M1.5 8.5l4.5 4.5L14.5 3" />
      </svg>
    )}
    {label}
  </button>
);
