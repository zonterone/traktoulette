import { fromAsyncThrowable } from "neverthrow";
import { useRef, useState } from "react";

type Props = { label: string; value: string };

const write = fromAsyncThrowable(
  (text: string) => navigator.clipboard.writeText(text),
  (error) => error,
);

export const CopyValue = ({ label, value }: Props) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);

  const copy = () => {
    void write(value)
      .andTee(() => {
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .orTee(console.error);
  };

  return (
    <div className="flex min-block-[66px] items-center gap-3 border-bs-2 border-panel">
      <div className="flex-1 leading-[1.3]">
        <p className="text-caption text-muted">{label}</p>
        <p className="text-read wrap-anywhere select-all">{value}</p>
      </div>
      <div aria-live="polite" className="inline-24 flex-none">
        <button
          type="button"
          onClick={copy}
          data-copied={copied}
          className="flex block-12 inline-full items-center justify-center gap-[7px] bg-panel text-ui leading-none font-semibold data-[copied=true]:bg-signal data-[copied=true]:text-ground"
        >
          {copied && (
            <svg aria-hidden="true" className="flex-none" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="3">
              <path d="M1.5 8.5l4.5 4.5L14.5 3" />
            </svg>
          )}
          <span>
            {copied ? "Copied" : "Copy"} <span className="sr-only">{label}</span>
          </span>
        </button>
      </div>
    </div>
  );
};
