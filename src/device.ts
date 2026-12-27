import { fromThrowable } from "neverthrow";
import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import type { Choice } from "./choice";
import type { Movie } from "./movie";
import { type Filters, NO_FILTERS } from "./picker";

const DEVICE = "traktoulette";

type Saved = {
  clientId: string | null;
  lastPick: Movie | null;
  isLastPickWatched: boolean;
  lastPickScore: number | null;
  shown: number[];
  filters: Filters;
  isWeighted: boolean;
};

type Device = Saved & {
  reload: () => void;
  saveClientId: (clientId: string) => void;
  confirmChoice: (choice: Choice) => void;
  savePick: (pick: { movie: Movie; shown: number[] }) => void;
  forgetPicks: () => void;
  saveFilters: (change: Partial<Filters>) => void;
  saveWeighted: (isWeighted: boolean) => void;
};

const NOTHING_SAVED: Saved = {
  clientId: null,
  lastPick: null,
  isLastPickWatched: false,
  lastPickScore: null,
  shown: [],
  filters: NO_FILTERS,
  isWeighted: true,
};

const isKept = isMatching({ state: P._ });

const isClientIdHolder = (value: unknown): value is { clientId: string } =>
  typeof value === "object" && value !== null && "clientId" in value && typeof value.clientId === "string";

const optionalText = P.union(P.string, null);
const optionalNumber = P.union(P.number, null);

const isPickHolder = isMatching({
  lastPick: {
    id: P.number,
    slug: optionalText,
    title: P.string,
    year: optionalNumber,
    released: optionalText,
    runtimeMinutes: optionalNumber,
    genres: P.array(P.string),
    ratingPercent: optionalNumber,
    overview: optionalText,
    trailer: optionalText,
    poster: optionalText,
    addedAtMs: optionalNumber,
  },
});

const isWatchedHolder = isMatching({ isLastPickWatched: P.boolean });

const isScoreHolder = isMatching({ lastPickScore: optionalNumber });

const isRoundHolder = isMatching({ shown: P.array(P.number) });

const isFiltersHolder = isMatching({
  filters: {
    genres: P.array(P.string),
    fromYear: optionalNumber,
    toYear: optionalNumber,
    maxMinutes: optionalNumber,
    minPercent: optionalNumber,
  },
});

const isWeightedHolder = isMatching({ isWeighted: P.boolean });

const parse = fromThrowable((text: string): unknown => JSON.parse(text), (error) => error);

const read = (): Saved => {
  const text = localStorage.getItem(DEVICE);
  const kept = text === null ? null : parse(text).unwrapOr(null);
  const stored = isKept(kept) ? kept.state : null;
  return {
    ...NOTHING_SAVED,
    ...(isClientIdHolder(stored) && { clientId: stored.clientId }),
    ...(isFiltersHolder(stored) && { filters: stored.filters }),
    ...(isPickHolder(stored) && { lastPick: stored.lastPick }),
    ...(isWatchedHolder(stored) && { isLastPickWatched: stored.isLastPickWatched }),
    ...(isScoreHolder(stored) && { lastPickScore: stored.lastPickScore }),
    ...(isRoundHolder(stored) && { shown: stored.shown }),
    ...(isWeightedHolder(stored) && { isWeighted: stored.isWeighted }),
  };
};

const write = (change: Partial<Saved>) =>
  localStorage.setItem(DEVICE, JSON.stringify({ state: { ...read(), ...change }, version: 0 }));

const confirmed = (
  { lastPick, isLastPickWatched, lastPickScore }: Saved,
  { movieId, watchedAt, score }: Choice,
): Partial<Saved> =>
  lastPick?.id === movieId
    ? { isLastPickWatched: isLastPickWatched || watchedAt !== null, lastPickScore: score ?? lastPickScore }
    : {};

export const createDevice = () =>
  createStore<Device>()((set, get) => {
    // Another open tab may have saved something since: only the change goes over it, and the rest is taken from it.
    const save = (change: Partial<Saved>) => {
      write(change);
      set(read());
    };

    return {
      ...read(),
      reload: () => set(read()),
      saveClientId: (clientId) => save({ clientId }),
      // Without a reload: the card open in this tab may show another movie than the last pick of the newest spin.
      confirmChoice: (choice) => {
        write(confirmed(read(), choice));
        set(confirmed(get(), choice));
      },
      savePick: ({ movie, shown }) =>
        save({ lastPick: movie, isLastPickWatched: false, lastPickScore: null, shown }),
      forgetPicks: () => save({ lastPick: null, isLastPickWatched: false, lastPickScore: null, shown: [] }),
      saveFilters: (change) => save({ filters: { ...read().filters, ...change } }),
      saveWeighted: (isWeighted) => save({ isWeighted }),
    };
  });

export type DeviceStore = ReturnType<typeof createDevice>;
