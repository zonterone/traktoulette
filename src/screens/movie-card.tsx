import { useRouteContext } from "@tanstack/react-router";
import { useRef } from "react";
import { useStore } from "zustand";
import { duration, genreName } from "../labels";
import type { Movie } from "../movie";
import { traktPage } from "../trakt-movie";
import { BackButton } from "../ui/back-button";
import { SpinButton } from "../ui/spin-button";
import { TextLink } from "../ui/text-link";
import { useSpin } from "../use-spin";

const facts = ({ year, runtimeMinutes, genres }: Movie) =>
  [year, runtimeMinutes === null ? null : duration(runtimeMinutes), ...genres.map(genreName)]
    .filter((fact) => fact !== null)
    .join(", ");

export const MovieCard = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const movie = useStore(device, (state) => state.lastPick);
  const { size, spin, isSpinning, cut } = useSpin();
  const details = useRef<HTMLDivElement>(null);
  if (movie === null) return null;

  const summary = facts(movie);

  const spinAgain = () => {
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
        <div
          aria-hidden={isSpinning}
          className="absolute inset-x-0 inset-bs-0 aspect-2/3 min-block-[calc(100%-190px)] overflow-clip bg-panel aria-hidden:opacity-0"
        >
          {movie.poster !== null && (
            <img key={movie.poster} src={movie.poster} alt="Movie poster" className="block-full inline-full object-cover" />
          )}
        </div>
        <div className="flex-[1_0_min(220px,26dvh)]" />
        <div className="relative flex-none bg-shade px-5 pbs-15 pbe-3">
          <h1 aria-live="polite" className="flex min-block-11 items-end font-display text-title leading-[0.92] uppercase">
            {cut === null ? movie.title : <span aria-hidden="true" className="text-muted">{cut}</span>}
          </h1>
          <div aria-hidden={isSpinning} className="aria-hidden:invisible">
            {summary !== "" && <p className="mbs-2 text-ui leading-[1.4] font-medium">{summary}</p>}
            {movie.ratingPercent !== null && (
              <p className="mbs-0.5 text-ui leading-[1.4] font-semibold">{`Trakt ${movie.ratingPercent}%`}</p>
            )}
            {movie.overview !== null && <p className="mbs-2 text-read leading-[1.45]">{movie.overview}</p>}
            <div className="mbs-0.5 flex gap-7">
              <TextLink label="Open on Trakt" href={traktPage(movie)} />
            </div>
          </div>
        </div>
      </div>
      <SpinButton kind="again" disabled={size === 0} onClick={spinAgain}>
        Spin again
      </SpinButton>
    </div>
  );
};
