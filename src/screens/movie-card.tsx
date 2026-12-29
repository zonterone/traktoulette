import { useRouteContext } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { match, P } from "ts-pattern";
import { useStore } from "zustand";
import type { Choice } from "../choice";
import { duration, genreName } from "../labels";
import type { Movie } from "../movie";
import { UNDO_SECONDS } from "../recorder";
import { traktPage } from "../trakt-movie";
import { BackButton } from "../ui/back-button";
import { Cell } from "../ui/cell";
import { Message } from "../ui/message";
import { Sheet } from "../ui/sheet";
import { SpinButton } from "../ui/spin-button";
import { tapOutside } from "../ui/tap-outside";
import { TextAction } from "../ui/text-action";
import { TextLink } from "../ui/text-link";
import { useSpin } from "../use-spin";
import { Poster } from "./poster";
import { RatePanel } from "./rate-panel";
import { Ratings } from "./ratings";
import { WhenPanel } from "./when-panel";

const facts = ({ year, runtimeMinutes, genres }: Movie) =>
  [year, runtimeMinutes === null ? null : duration(runtimeMinutes), ...genres.map(genreName)]
    .filter((fact) => fact !== null)
    .join(", ");

const announce = (choice: Choice) =>
  match(choice)
    .with({ score: null }, () => "Marked as watched")
    .with({ watchedAt: null, score: P.select() }, (score) => `Score is now ${score}/10`)
    .with({ score: P.select() }, (score) => `Rated ${score}/10, watched`)
    .exhaustive();

type Question = { about: "score" } | { about: "date"; score: number | null };

export const MovieCard = () => {
  const { device, recorder } = useRouteContext({ from: "__root__" });
  const movie = useStore(device, (state) => state.lastPick);
  const { size, spin, isSpinning, cut } = useSpin();
  const details = useRef<HTMLDivElement>(null);
  const isWatched = useStore(device, (state) => state.isLastPickWatched);
  const savedScore = useStore(device, (state) => state.lastPickScore);
  const undoable = useStore(recorder.recording, (state) => state.undoable);
  const unsent = useStore(recorder.unsent, (state) => state.choices);
  const [question, setQuestion] = useState<Question | null>(null);
  if (movie === null) return null;

  const summary = facts(movie);
  const waiting = isSpinning ? [] : unsent.filter(({ movieId }) => movieId === movie.id);
  const isWatchWaiting = waiting.some(({ watchedAt }) => watchedAt !== null);
  const isScoreWaiting = waiting.some(({ score }) => score !== null && score !== savedScore);
  const score = waiting.findLast((choice) => choice.score !== null)?.score ?? savedScore;

  const rate = (picked: number) => {
    if (!isWatched && !isWatchWaiting) {
      setQuestion({ about: "date", score: picked });
      return;
    }
    recorder.record({ movieId: movie.id, watchedAt: null, score: picked });
    setQuestion(null);
  };

  const spinAgain = () => {
    if (isSpinning) return;
    recorder.sendNow();
    spin();
    if (details.current !== null) details.current.scrollTop = 0;
  };

  return (
    <div
      onClick={tapOutside(() => setQuestion(null))}
      className="relative -mbs-(--top-space) flex min-block-0 flex-1 flex-col"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 inset-bs-0 z-10 block-[calc(var(--top-space)*1.4)] bg-linear-to-b from-ground/80 via-ground/55 to-transparent"
      />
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
      {undoable !== null && question === null && (
        <Message
          title={announce(undoable.choice)}
          text={`Sends to Trakt in ${undoable.secondsLeft} s`}
          timeLeft={undoable.secondsLeft / UNDO_SECONDS}
          action={
            <div className="inline-28 flex-none">
              <Cell kind="action" isOn isPush label="Undo" onClick={recorder.undo} />
            </div>
          }
        />
      )}
      {undoable === null && question === null && waiting.some(({ failures }) => failures > 0) && (
        <Message
          title="Saved on this phone"
          text="Not on Trakt yet. Sends when the app is open and online."
          action={<TextAction label="Try again" onClick={recorder.retry} />}
        />
      )}
      <div inert={question !== null} className="grid flex-none grid-cols-[1fr_2fr] grid-rows-[58px_58px] gap-0.5">
        <Cell
          kind="action"
          label={score === null ? "Rate" : `${score}/10`}
          isWaiting={isScoreWaiting}
          isSent={score !== null && !isScoreWaiting}
          disabled={isSpinning}
          onClick={() => setQuestion({ about: "score" })}
        />
        <div className="row-span-2">
          <SpinButton kind="again" disabled={size === 0} onClick={spinAgain}>
            Spin again
          </SpinButton>
        </div>
        <Cell
          kind="action"
          label="Watched"
          isWaiting={isWatchWaiting}
          isSent={isWatched && !isWatchWaiting}
          isLocked={isWatched || isWatchWaiting}
          disabled={isSpinning}
          onClick={() => setQuestion({ about: "date", score: null })}
        />
      </div>
      {question !== null && (
        <Sheet>
          {match(question)
            .with({ about: "score" }, () => (
              <RatePanel
                score={score}
                onPick={rate}
                onCancel={() => setQuestion(null)}
              />
            ))
            .with({ about: "date" }, ({ score: picked }) => (
              <WhenPanel
                movie={movie}
                onAnswer={(watchedAt) => {
                  recorder.record({ movieId: movie.id, watchedAt, score: picked });
                  setQuestion(null);
                }}
                onCancel={() => setQuestion(null)}
              />
            ))
            .exhaustive()}
        </Sheet>
      )}
    </div>
  );
};
