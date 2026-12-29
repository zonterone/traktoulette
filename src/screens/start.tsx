import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { type MouseEvent, type ReactNode, useEffect, useState } from "react";
import { match, P } from "ts-pattern";
import { useStore } from "zustand";
import { type FilterKey, phrase } from "../filters";
import { NO_FILTERS, pool } from "../picker";
import { thisYear, today } from "../today";
import { FilterWord } from "../ui/filter-word";
import { IconButton } from "../ui/icon-button";
import { LastPick } from "../ui/last-pick";
import { Message } from "../ui/message";
import { Sheet } from "../ui/sheet";
import { SpinButton } from "../ui/spin-button";
import { TextAction } from "../ui/text-action";
import { useSpin } from "../use-spin";
import { useWatchlist } from "../use-watchlist";
import { FilterPanel } from "./filter-panel";

const Ready = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const saveFilters = useStore(device, (state) => state.saveFilters);
  const navigate = useNavigate();
  const { data = [], isFetching, isError, refetch } = useWatchlist();
  const { size, spin } = useSpin();
  const total = pool(data, today(), NO_FILTERS).length;

  const open = () => {
    spin();
    void navigate({ to: "/movie" });
  };

  return match({ size, total, isFetching, isError })
    .with({ size: P.number.positive() }, () => (
      <>
        <LastPick />
        <SpinButton onClick={open}>{`Spin (${size})`}</SpinButton>
      </>
    ))
    .with({ total: P.number.positive() }, () => (
      <>
        <Message
          title="No movies match"
          text="Tap a word above to loosen it."
          action={<TextAction label="Reset" onClick={() => saveFilters(NO_FILTERS)} />}
        />
        <LastPick />
        <SpinButton disabled>Spin (0)</SpinButton>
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
        <LastPick />
        <SpinButton onClick={() => void refetch()}>Try again</SpinButton>
      </>
    ))
    .exhaustive();
};

type NoConnectionProps = { onRetry: () => void; children?: ReactNode };

const NoConnection = ({ onRetry, children }: NoConnectionProps) => (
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
      <Connect
        message={<Message title="Connect your Trakt account" text="Movies come from your watchlist." />}
      />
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
  const { device } = useRouteContext({ from: "__root__" });
  const filters = useStore(device, (state) => state.filters);
  const navigate = useNavigate();
  const [open, setOpen] = useState<FilterKey | null>(null);

  const dismiss = ({ target }: MouseEvent) => {
    if (target instanceof Element && target.closest("button, [data-sheet]") === null) setOpen(null);
  };

  return (
    <div onClick={dismiss} className="relative flex min-block-0 flex-1 flex-col">
      <header
        inert={open !== null}
        data-dim={open !== null}
        className="recede flex block-13 flex-none items-center justify-between ps-5 pe-2.5"
      >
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
        <p className="flex flex-wrap gap-x-[0.22em] font-display text-filters leading-[1.12] text-muted uppercase">
          {phrase(filters, thisYear()).map(({ key, before, ...word }) => (
            <span
              key={key}
              data-dim={open !== null && open !== key}
              className="recede inline-flex max-inline-full flex-wrap gap-x-[0.22em]"
            >
              <span data-dim={open === key} className="recede">{before}</span>
              <FilterWord {...word} isOpen={open === key} onClick={() => setOpen(open === key ? null : key)} />
            </span>
          ))}
        </p>
      </div>
      {open !== null && (
        <Sheet>
          <FilterPanel key={open} filter={open} onClose={() => setOpen(null)} />
        </Sheet>
      )}
      <div
        data-covered={open !== null}
        className="flex-none data-[covered=true]:opacity-0 motion-safe:data-[covered=true]:transition-[opacity,visibility] motion-safe:data-[covered=true]:duration-250"
        style={{ visibility: open === null ? "visible" : "hidden" }}
      >
        <Connection />
      </div>
    </div>
  );
};
