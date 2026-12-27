import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";

export const UNSENT = "traktoulette-unsent";
export const MAX_RETRY_MS = 5 * 60_000;

const unsentPattern = {
  id: P.string,
  movieId: P.number,
  watchedAt: P.union(P.string, null),
  score: P.union(P.number, null),
  confirmed: P.array(P.union("history", "rating", "watchlist")),
  isPlayTried: P.boolean,
  failures: P.number,
  notBeforeMs: P.number,
  failedAtMs: P.optional(P.number),
} as const;
export type Unsent = P.infer<typeof unsentPattern>;

const isUnsent = isMatching(unsentPattern);
const isHolder = isMatching({ choices: P.array(P.any) });

// The upper limit is for a phone whose clock was set back.
export const isDue = ({ notBeforeMs }: Unsent) => {
  const waitMs = notBeforeMs - Date.now();
  return waitMs <= 0 || waitMs > MAX_RETRY_MS;
};

export const isUndoable = (choice: Unsent) => choice.failures === 0 && !isDue(choice);

export const createUnsent = () => {
  const store = createStore<{ choices: Unsent[] }>()(
    persist(() => ({ choices: [] }), {
      name: UNSENT,
      merge: (stored) => ({ choices: isHolder(stored) ? stored.choices.filter(isUnsent) : [] }),
    }),
  );

  const read = () => {
    void store.persist.rehydrate();
    return store.getState().choices;
  };

  const change = (next: (choices: Unsent[]) => Unsent[]) => store.setState({ choices: next(read()) });

  return { store, read, change };
};

export type UnsentChoices = ReturnType<typeof createUnsent>;

export const isUndoOpen = () => createUnsent().read().some(isUndoable);
