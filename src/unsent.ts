import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";

export const UNSENT = "traktoulette-unsent";

const unsentPattern = {
  id: P.string,
  movieId: P.number,
  watchedAt: P.union(P.string, null),
  score: P.union(P.number, null),
  confirmed: P.array(P.union("history", "rating", "watchlist")),
  isPlayTried: P.boolean,
  failures: P.number,
  notBeforeMs: P.number,
} as const;
export type Unsent = P.infer<typeof unsentPattern>;

const isUnsent = isMatching(unsentPattern);
const isHolder = isMatching({ choices: P.array(P.any) });

export const createUnsent = () => {
  // Apart from the device store: a tab saves that one whole, which would bring back what another tab has sent.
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
