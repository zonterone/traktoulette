import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { match, P } from "ts-pattern";
import { useStore } from "zustand";
import { IconButton } from "../ui/icon-button";
import { LastPick } from "../ui/last-pick";
import { Message } from "../ui/message";
import { SpinButton } from "../ui/spin-button";
import { TextAction } from "../ui/text-action";
import { useSpin } from "../use-spin";
import { useWatchlist } from "../use-watchlist";

const phrase = [
  { before: "Tonight", value: "any genre" },
  { before: "from", value: "any year" },
  { before: "to", value: new Date().getFullYear() },
  { before: "of", value: "any length" },
  { before: "rated", value: "anything" },
];

const Ready = () => {
  const navigate = useNavigate();
  const { isFetching, isError, refetch } = useWatchlist();
  const { size, spin } = useSpin();

  const open = () => {
    spin();
    void navigate({ to: "/movie" });
  };

  return match({ size, isFetching, isError })
    .with({ size: P.number.positive() }, () => (
      <>
        <LastPick />
        <SpinButton onClick={open}>{`Spin (${size})`}</SpinButton>
      </>
    ))
    .with({ isFetching: true }, () => (
      <>
        <LastPick />
        <SpinButton disabled>Loading</SpinButton>
      </>
    ))
    .with({ isError: true }, () => (
      <NoConnection onRetry={() => void refetch()}>
        <LastPick />
      </NoConnection>
    ))
    .with({ isError: false }, () => (
      <>
        <Message title="Your watchlist is empty" text="Add movies to it on Trakt." />
        <SpinButton onClick={() => void refetch()}>Try again</SpinButton>
      </>
    ))
    .exhaustive();
};

const NoConnection = ({ onRetry, children }: { onRetry: () => void; children?: ReactNode }) => (
  <>
    <Message title="Can’t load your watchlist" text="Check your connection." />
    {children}
    <SpinButton onClick={onRetry}>Try again</SpinButton>
  </>
);

const Connect = ({ message }: { message: ReactNode }) => {
  const { device, trakt } = useRouteContext({ from: "__root__" });
  const clientId = useStore(device, (state) => state.clientId);

  return (
    <>
      {message}
      <SpinButton onClick={() => clientId !== null && trakt.connect(clientId)}>Connect</SpinButton>
    </>
  );
};

const Connection = () => {
  const { trakt } = useRouteContext({ from: "__root__" });
  const navigate = useNavigate();
  const { session } = useStore(trakt.access);
  const signIn = useStore(trakt.signIn);

  useEffect(() => {
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) trakt.resume();
    };
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, [trakt]);

  if (session !== null) return <Ready />;
  return match(signIn)
    .with({ status: "idle" }, () => (
      <Connect message={<Message title="Connect your Trakt account" text="Movies come from your watchlist." />} />
    ))
    .with({ status: "connecting" }, () => <SpinButton disabled>Loading</SpinButton>)
    .with({ status: "refused" }, () => (
      <Connect
        message={
          <Message
            title="Trakt didn’t connect"
            text="Connect again."
            action={<TextAction label="Check client ID" onClick={() => void navigate({ to: "/setup" })} />}
          />
        }
      />
    ))
    .with({ status: "offline", retry: P.select() }, (retry) => <NoConnection onRetry={retry} />)
    .exhaustive();
};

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
      <Connection />
    </>
  );
};
