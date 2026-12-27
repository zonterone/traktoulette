import { createStore } from "zustand";
import type { Movie } from "./movie";

const CUTS_MS = [90, 90, 90, 90, 90, 90, 90, 90, 100, 100, 110, 120, 140, 170, 210, 260, 320, 390, 480];
const HOLD_MS = 650;

type Cut = { title: string; ms: number };
type Reel = { isSpinning: boolean; cut: string | null };

const STILL: Reel = { isSpinning: false, cut: null };

export const cutsTo = (picked: Movie, movies: Movie[], random: () => number): Cut[] => {
  const others = movies
    .filter(({ id }) => id !== picked.id)
    .map((movie) => ({ movie, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ movie }) => movie);
  const loop = [picked, ...others];
  return CUTS_MS.map((ms, index) => {
    const { title } = loop[(CUTS_MS.length - index) % loop.length] ?? picked;
    return { title, ms };
  });
};

const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const createReel = () => {
  const state = createStore<Reel>(() => STILL);
  let timer: number | undefined;

  const stop = () => {
    window.clearTimeout(timer);
    state.setState(STILL);
  };

  const run = ([cut, ...rest]: Cut[]) => {
    state.setState({ isSpinning: true, cut: cut?.title ?? null });
    timer = cut === undefined ? window.setTimeout(stop, HOLD_MS) : window.setTimeout(run, cut.ms, rest);
  };

  return {
    state,
    stop,
    play: (cuts: Cut[]) => {
      stop();
      if (!isCalm()) run(cuts);
    },
  };
};

export type ReelPlayer = ReturnType<typeof createReel>;
