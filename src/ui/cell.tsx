type Props = { kind?: "option" | "action"; label: string; isOn?: boolean; onClick: () => void };

export const Cell = ({ kind = "option", label, isOn, onClick }: Props) => (
  <button
    type="button"
    data-kind={kind}
    aria-pressed={isOn}
    onClick={onClick}
    className="block-12 inline-full flex-none bg-panel px-3 text-ui leading-none font-semibold whitespace-nowrap aria-pressed:bg-signal aria-pressed:text-ground data-[kind=action]:block-[58px] data-[kind=action]:px-2"
  >
    {label}
  </button>
);
