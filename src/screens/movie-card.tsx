import { useRouteContext } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useStore } from "zustand";
import { duration, genreName } from "../labels";
import type { Movie } from "../movie";
import { traktPage } from "../trakt-movie";
import { BackButton } from "../ui/back-button";
import { Cell } from "../ui/cell";
import { Message } from "../ui/message";
import { SpinButton } from "../ui/spin-button";
import { TextLink } from "../ui/text-link";
import { useSpin } from "../use-spin";
import { UNDO_SECONDS } from "../watch-recorder";
import { Poster } from "./poster";
import { Ratings } from "./ratings";
import { WhenPanel } from "./when-panel";

const facts = ({ year, runtimeMinutes, genres }: Movie) =>
  [year, runtimeMinutes === null ? null : duration(runtimeMinutes), ...genres.map(genreName)]
    .filter((fact) => fact !== null)
    .join(", ");

export const MovieCard = () => {
  const { device, recorder } = useRouteContext({ from: "__root__" });
  const movie = useStore(device, (state) => state.lastPick);
  const { size, spin, isSpinning, cut } = useSpin();
  const details = useRef<HTMLDivElement>(null);
  const isWatched = useStore(device, (state) => state.isLastPickWatched);
  const { undoable, unconfirmed } = useStore(recorder.recording);
  const [isAsking, setIsAsking] = useState(false);
  if (movie === null) return null;

  const summary = facts(movie);
  const isWaiting =
    !isSpinning &&
    (undoable?.watch.movieId === movie.id || unconfirmed.some(({ movieId }) => movieId === movie.id));

  const spinAgain = () => {
    if (isSpinning) return;
    recorder.sendNow();
    spin();
    if (details.current !== null) details.current.scrollTop = 0;
  };

  return (
    <div className="relative -mbs-(--top-space) flex min-block-0 flex-1 flex-col">
      <header className="absolute inset-s-2 inset-bs-(--top-space) z-10">
        <BackButton />
      </header>
      <div
        ref={details}
        className="relative flex min-block-0 flex-1 flex-col overflow-x-clip overflow-y-auto overscroll-contain [scrollbar-width:none]"
      >
        <Poster key={movie.id} src={movie.poster} isHidden={isSpinning} />
        <div className="flex-[1_0_min(220px,26dvh)]" />
        <div className="relative flex-none bg-shade px-5 pbs-15 pbe-3">
          <h1 aria-live="polite" className="flex min-block-11 items-end font-display text-title leading-[0.92] uppercase">
            {cut === null ? movie.title : <span aria-hidden="true" className="text-muted">{cut}</span>}
          </h1>
          <div aria-hidden={isSpinning} className="aria-hidden:invisible">
            {summary !== "" && <p className="mbs-2 text-ui leading-[1.4] font-medium">{summary}</p>}
            <Ratings movie={movie} />
            {movie.overview !== null && <p className="mbs-2 text-read leading-[1.45]">{movie.overview}</p>}
            <div className="mbs-0.5 flex gap-7">
              {movie.trailer !== null && <TextLink label="Watch trailer" href={movie.trailer} />}
              <TextLink label="Open on Trakt" href={traktPage(movie)} />
            </div>
          </div>
        </div>
      </div>
      {undoable !== null && !isAsking && (
        <Message
          title="Marked as watched"
          text={`Sends to Trakt in ${undoable.secondsLeft} s`}
          timeLeft={undoable.secondsLeft / UNDO_SECONDS}
          action={
            <div className="inline-28 flex-none">
              <Cell kind="action" isOn isPush label="Undo" onClick={recorder.undo} />
            </div>
          }
        />
      )}
      <div inert={isAsking} className="grid flex-none grid-cols-[1fr_2fr] grid-rows-[58px_58px] gap-0.5">
        {/* TODO(#12): open the rating, disabled only while isSpinning */}
        <Cell kind="action" label="Rate" disabled onClick={() => {}} />
        <div className="row-span-2">
          <SpinButton kind="again" disabled={size === 0} onClick={spinAgain}>
            Spin again
          </SpinButton>
        </div>
        <Cell
          kind="action"
          label="Watched"
          isWaiting={isWaiting}
          isSent={isWatched && !isWaiting}
          isLocked={isWatched || isWaiting}
          disabled={isSpinning}
          onClick={() => setIsAsking(true)}
        />
      </div>
      {isAsking && (
        <WhenPanel
          movie={movie}
          onAnswer={(watchedAt) => {
            recorder.record({ movieId: movie.id, watchedAt });
            setIsAsking(false);
          }}
          onCancel={() => setIsAsking(false)}
        />
      )}
    </div>
  );
};
