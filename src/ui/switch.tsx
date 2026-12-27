type Props = { label: string; isOn: boolean; onFlip: (isOn: boolean) => void };

export const Switch = ({ label, isOn, onFlip }: Props) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    onClick={() => onFlip(!isOn)}
    className="group flex min-block-21 inline-full flex-none items-center justify-between gap-4 border-bs-2 border-panel bg-ground px-5 py-3 text-start text-ui font-semibold"
  >
    <span className="leading-[1.3]">{label}</span>
    <span aria-hidden="true" className="flex flex-none items-center gap-2.5">
      <span className="inline-[26px] text-end">{isOn ? "On" : "Off"}</span>
      <span className="flex block-9 inline-16 border-2 border-muted p-1 group-aria-checked:justify-end group-aria-checked:border-signal group-aria-checked:bg-signal">
        <span className="block-6 inline-6 bg-muted group-aria-checked:bg-ground" />
      </span>
    </span>
  </button>
);
