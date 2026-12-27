type Props = { label: string; isOn: boolean; onClick: () => void };

export const Cell = ({ label, isOn, onClick }: Props) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className="block-12 inline-full bg-panel px-3 text-ui leading-none font-semibold whitespace-nowrap aria-pressed:bg-signal aria-pressed:text-ground"
  >
    {label}
  </button>
);
