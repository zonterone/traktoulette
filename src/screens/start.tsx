import { useNavigate } from "@tanstack/react-router";
import { IconButton } from "../ui/icon-button";
import { Message } from "../ui/message";
import { SpinButton } from "../ui/spin-button";

const phrase = [
  { before: "Tonight", value: "any genre" },
  { before: "from", value: "any year" },
  { before: "to", value: new Date().getFullYear() },
  { before: "of", value: "any length" },
  { before: "rated", value: "anything" },
];

export const Start = () => {
  const navigate = useNavigate();

  return (
    <>
      <header className="flex block-13 flex-none items-center justify-between ps-5 pe-2.5">
        <h1 className="text-lead leading-none font-semibold">Traktoulette</h1>
        <IconButton label="Settings" onClick={() => void navigate({ to: "/settings" })}>
          <svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
            <rect x="13.5" y="4.5" width="5" height="5" />
            <rect x="5.5" y="14.5" width="5" height="5" />
          </svg>
        </IconButton>
      </header>
      <div className="flex min-block-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 py-1 [scrollbar-width:none]">
        {/* TODO(#7): make the values buttons that open the filter options */}
        <p className="my-auto flex flex-wrap gap-x-[0.22em] font-display text-filters leading-[1.12] text-muted uppercase">
          {phrase.map(({ before, value }) => (
            <span key={before} className="inline-flex max-inline-full flex-wrap gap-x-[0.22em]">
              <span>{before}</span>
              <span className="min-block-11 text-fore underline decoration-dotted decoration-[3px] underline-offset-[0.12em]">
                {value}
              </span>
            </span>
          ))}
        </p>
      </div>
      <Message title="Connect your Trakt account" text="Movies come from your watchlist." />
      {/* TODO(#4): start the Trakt sign-in on press */}
      <SpinButton>Connect</SpinButton>
    </>
  );
};
