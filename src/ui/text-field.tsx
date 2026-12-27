import { useId } from "react";

type Props = {
  label: string;
  value: string;
  note: string;
  warning: string | null;
  error: string | null;
  onChange: (value: string) => void;
};

export const TextField = ({ label, value, note, warning, error, onChange }: Props) => {
  const id = useId();
  const alert = error ?? warning;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-caption leading-[1.3] text-muted">
          {label}
        </label>
        <input
          id={id}
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Paste it here"
          aria-invalid={error !== null}
          aria-describedby={`${id}-note`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="block-14 inline-full border-2 border-muted bg-ground px-3.5 text-ui placeholder:text-muted aria-invalid:border-3 aria-invalid:border-fore"
        />
      </div>
      <p id={`${id}-note`} aria-live="polite" className="flex gap-2 text-read leading-[1.35]">
        {alert === null ? (
          note
        ) : (
          <>
            <span
              aria-hidden="true"
              className="grid block-[22px] inline-[22px] flex-none place-items-center bg-fore leading-none font-semibold text-ground"
            >
              !
            </span>
            <span className="font-semibold">{alert}</span>
          </>
        )}
      </p>
    </div>
  );
};
