import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { match, P } from "ts-pattern";
import { useStore } from "zustand";
import { type FilterKey, phrase } from "../filters";
import { NO_FILTERS, pool } from "../picker";
import { thisYear, today } from "../today";
import { FilterWord } from "../ui/filter-word";
import { IconButton } from "../ui/icon-button";
import { LastPick } from "../ui/last-pick";
import { Message } from "../ui/message";
import { SpinButton } from "../ui/spin-button";
import { TextAction } from "../ui/text-action";
import { useSpin } from "../use-spin";
import { useWatchlist } from "../use-watchlist";
import { FilterPanel } from "./filter-panel";

const Ready = ({ isEditing }: { isEditing: boolean }) => {
  const { device } = useRouteContext({ from: "__root__" });
  const saveFilters = useStore(device, (state) => state.saveFilters);
  const navigate = useNavigate();
  const { data = [], isFetching, isError, refetch } = useWatchlist();
  const { size, spin } = useSpin();
  const total = pool(data, today(), NO_FILTERS).length;
  const lastPick = !isEditing && <LastPick />;

  const open = () => {
    spin();
    void navigate({ to: "/movie" });
  };

  return match({ size, total, isFetching, isError })
    .with({ size: P.number.positive() }, () => (
      <>
        {lastPick}
        <SpinButton onClick={open}>{`Spin (${size})`}</SpinButton>
      </>
    ))
    .with({ total: P.number.positive() }, () => (
      <>
        {!isEditing && (
          <Message
            title="No movies match"
            text="Tap a word above to loosen it."
            action={<TextAction label="Reset" onClick={() => saveFilters(NO_FILTERS)} />}
          />
        )}
        {lastPick}
        <SpinButton disabled>Spin (0)</SpinButton>
      </>
    ))
    .with({ isFetching: true }, () => (
      <>
        {lastPick}
        <SpinButton disabled>Loading</SpinButton>
      </>
    ))
    .with({ isError: true }, () => (
      <NoConnection isEditing={isEditing} onRetry={() => void refetch()}>
        {lastPick}
      </NoConnection>
    ))
    .with({ isError: false }, () => (
      <>
        {!isEditing && <Message title="Your watchlist is empty" text="Add movies to it on Trakt." />}
        {lastPick}
        <SpinButton onClick={() => void refetch()}>Try again</SpinButton>
      </>
    ))
    .exhaustive();
};

type NoConnectionProps = { isEditing: boolean; onRetry: () => void; children?: ReactNode };

const NoConnection = ({ isEditing, onRetry, children }: NoConnectionProps) => (
  <>
    {!isEditing && <Message title="Can’t load your watchlist" text="Check your connection." />}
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

const Connection = ({ isEditing }: { isEditing: boolean }) => {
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

  if (session !== null) return <Ready isEditing={isEditing} />;
  return match(signIn)
    .with({ status: "idle" }, () => (
      <Connect
        message={
          !isEditing && <Message title="Connect your Trakt account" text="Movies come from your watchlist." />
        }
      />
    ))
    .with({ status: "connecting" }, () => <SpinButton disabled>Loading</SpinButton>)
    .with({ status: "refused" }, () => (
      <Connect
        message={
          !isEditing && (
            <Message
              title="Trakt didn’t connect"
              text="Connect again."
              action={<TextAction label="Check client ID" onClick={() => void navigate({ to: "/setup" })} />}
            />
          )
        }
      />
    ))
    .with({ status: "offline", retry: P.select() }, (retry) => (
      <NoConnection isEditing={isEditing} onRetry={retry} />
    ))
    .exhaustive();
};

export const Start = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const filters = useStore(device, (state) => state.filters);
  const navigate = useNavigate();
  const [open, setOpen] = useState<FilterKey | null>(null);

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
        <p className="my-auto flex flex-wrap gap-x-[0.22em] font-display text-filters leading-[1.12] text-muted uppercase">
          {phrase(filters, thisYear()).map(({ key, before, ...word }) => (
            <span key={key} className="inline-flex max-inline-full flex-wrap gap-x-[0.22em]">
              <span>{before}</span>
              <FilterWord {...word} isOpen={open === key} onClick={() => setOpen(open === key ? null : key)} />
            </span>
          ))}
        </p>
      </div>
      {open !== null && <FilterPanel key={open} filter={open} onClose={() => setOpen(null)} />}
      <Connection isEditing={open !== null} />
    </>
  );
};
