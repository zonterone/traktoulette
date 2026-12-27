import { createStore } from "zustand";
import { persist } from "zustand/middleware";

type Device = {
  clientId: string | null;
  saveClientId: (clientId: string) => void;
};

const isClientIdHolder = (value: unknown): value is { clientId: string } =>
  typeof value === "object" && value !== null && "clientId" in value && typeof value.clientId === "string";

export const createDevice = () =>
  createStore<Device>()(
    persist(
      (set) => ({
        clientId: null,
        saveClientId: (clientId) => set({ clientId }),
      }),
      {
        name: "traktoulette",
        merge: (stored, initial) =>
          isClientIdHolder(stored) ? { ...initial, clientId: stored.clientId } : initial,
      },
    ),
  );

export type DeviceStore = ReturnType<typeof createDevice>;
