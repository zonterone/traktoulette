import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import { type Filters, NO_FILTERS } from "./picker";

type Device = {
  clientId: string | null;
  saveClientId: (clientId: string) => void;
  filters: Filters;
  saveFilters: (change: Partial<Filters>) => void;
};

const isClientIdHolder = (value: unknown): value is { clientId: string } =>
  typeof value === "object" && value !== null && "clientId" in value && typeof value.clientId === "string";

const optionalNumber = P.union(P.number, null);
const isFiltersHolder = isMatching({
  filters: {
    genres: P.array(P.string),
    fromYear: optionalNumber,
    toYear: optionalNumber,
    maxMinutes: optionalNumber,
    minPercent: optionalNumber,
  },
});

export const createDevice = () =>
  createStore<Device>()(
    persist(
      (set) => ({
        clientId: null,
        saveClientId: (clientId) => set({ clientId }),
        filters: NO_FILTERS,
        saveFilters: (change) => set(({ filters }) => ({ filters: { ...filters, ...change } })),
      }),
      {
        name: "traktoulette",
        merge: (stored, initial) => ({
          ...initial,
          ...(isClientIdHolder(stored) && { clientId: stored.clientId }),
          ...(isFiltersHolder(stored) && { filters: stored.filters }),
        }),
      },
    ),
  );

export type DeviceStore = ReturnType<typeof createDevice>;
