type Props = { label: string; onClick: () => void };

export const TextAction = ({ label, onClick }: Props) => (
  <button
    type="button"
    onClick={onClick}
    className="min-block-11 min-inline-14 flex-none text-end text-ui font-semibold whitespace-nowrap text-signal underline underline-offset-4"
  >
    {label}
  </button>
);
