import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Movie } from "./movie";
import { type Filters, NO_FILTERS } from "./picker";

type Device = {
  clientId: string | null;
  saveClientId: (clientId: string) => void;
  lastPick: Movie | null;
  isLastPickWatched: boolean;
  confirmWatched: (movieId: number) => void;
  shown: number[];
  savePick: (pick: { movie: Movie; shown: number[] }) => void;
  forgetPicks: () => void;
  filters: Filters;
  saveFilters: (change: Partial<Filters>) => void;
  isWeighted: boolean;
  saveWeighted: (isWeighted: boolean) => void;
};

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

export const createDevice = () =>
  createStore<Device>()(
    persist(
      (set) => ({
        clientId: null,
        saveClientId: (clientId) => set({ clientId }),
        lastPick: null,
        isLastPickWatched: false,
        confirmWatched: (movieId) =>
          set(({ lastPick, isLastPickWatched }) => ({
            isLastPickWatched: isLastPickWatched || lastPick?.id === movieId,
          })),
        shown: [],
        savePick: ({ movie, shown }) => set({ lastPick: movie, isLastPickWatched: false, shown }),
        forgetPicks: () => set({ lastPick: null, isLastPickWatched: false, shown: [] }),
        filters: NO_FILTERS,
        saveFilters: (change) => set(({ filters }) => ({ filters: { ...filters, ...change } })),
        isWeighted: true,
        saveWeighted: (isWeighted) => set({ isWeighted }),
      }),
      {
        name: "traktoulette",
        merge: (stored, initial) => ({
          ...initial,
          ...(isClientIdHolder(stored) && { clientId: stored.clientId }),
          ...(isFiltersHolder(stored) && { filters: stored.filters }),
          ...(isPickHolder(stored) && { lastPick: stored.lastPick }),
          ...(isWatchedHolder(stored) && { isLastPickWatched: stored.isLastPickWatched }),
          ...(isRoundHolder(stored) && { shown: stored.shown }),
          ...(isWeightedHolder(stored) && { isWeighted: stored.isWeighted }),
        }),
      },
    ),
  );

export type DeviceStore = ReturnType<typeof createDevice>;
