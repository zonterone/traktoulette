import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Movie } from "./movie";

type Device = {
  clientId: string | null;
  saveClientId: (clientId: string) => void;
  lastPick: Movie | null;
  shown: number[];
  savePick: (pick: { movie: Movie; shown: number[] }) => void;
};

const isClientIdHolder = (value: unknown): value is { clientId: string } =>
  typeof value === "object" && value !== null && "clientId" in value && typeof value.clientId === "string";

const text = P.union(P.string, null);
const number = P.union(P.number, null);

const isPickHolder = isMatching({
  lastPick: {
    id: P.number,
    slug: text,
    title: P.string,
    year: number,
    released: text,
    runtimeMinutes: number,
    genres: P.array(P.string),
    ratingPercent: number,
    overview: text,
    trailer: text,
    poster: text,
    addedAtMs: number,
  },
});

const isRoundHolder = isMatching({ shown: P.array(P.number) });

export const createDevice = () =>
  createStore<Device>()(
    persist(
      (set) => ({
        clientId: null,
        saveClientId: (clientId) => set({ clientId }),
        lastPick: null,
        shown: [],
        savePick: ({ movie, shown }) => set({ lastPick: movie, shown }),
      }),
      {
        name: "traktoulette",
        merge: (stored, initial) => ({
          ...initial,
          clientId: isClientIdHolder(stored) ? stored.clientId : initial.clientId,
          lastPick: isPickHolder(stored) ? stored.lastPick : initial.lastPick,
          shown: isRoundHolder(stored) ? stored.shown : initial.shown,
        }),
      },
    ),
  );

export type DeviceStore = ReturnType<typeof createDevice>;
