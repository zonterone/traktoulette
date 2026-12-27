import { fromPromise } from "neverthrow";
import { isMatching, P } from "ts-pattern";
import type { Choice } from "./choice";
import type { Trakt } from "./trakt";
import { isDue, isUndoable, MAX_RETRY_MS, UNSENT, type Unsent, type UnsentChoices } from "./unsent";

const FIRST_RETRY_MS = 10_000;
const SENDING = "traktoulette-sending";
const CONFIRMED = "traktoulette-confirmed";

const isChoice = isMatching({
  movieId: P.number,
  watchedAt: P.union(P.string, null),
  score: P.union(P.number, null),
});

const firstOfEachMovie = (choices: Unsent[]) =>
  choices.filter(({ movieId }, index) => choices.findIndex((other) => other.movieId === movieId) === index);

// By the last failure: a movie that Trakt always fails on would otherwise be tried first every time.
const nextOf = (choices: Unsent[]) =>
  firstOfEachMovie(choices)
    .filter(isDue)
    .toSorted((a, b) => (a.failedAtMs ?? 0) - (b.failedAtMs ?? 0))
    .at(0);

type Options = { unsent: UnsentChoices; trakt: Trakt; confirm: (choice: Choice) => void };

export const keepSending = ({ unsent, trakt, confirm }: Options) => {
  const closing = new AbortController();
  const { signal } = closing;
  const closed = new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve()));
  const channel = new BroadcastChannel(CONFIRMED);
  let timer: number | undefined;
  let isSending = false;

  const patch = (id: string, changes: Partial<Unsent>) =>
    unsent.change((choices) => choices.map((choice) => (choice.id === id ? { ...choice, ...changes } : choice)));

  const addPlay = (id: string, movieId: number, watchedAt: string) => {
    patch(id, { isPlayTried: true });
    return trakt.addToHistory(movieId, watchedAt).map(() => true);
  };

  const steps = ({ id, movieId, watchedAt, score, confirmed, isPlayTried }: Unsent) => {
    const done = (step: Unsent["confirmed"][number]): Partial<Unsent> => ({ confirmed: [...confirmed, step] });
    return [
      ...(watchedAt === null || confirmed.includes("history")
        ? []
        : [
            () =>
              (isPlayTried ? trakt.hasPlay(movieId, watchedAt) : addPlay(id, movieId, watchedAt)).map((isThere) =>
                isThere ? done("history") : { isPlayTried: false },
              ),
          ]),
      ...(score === null || confirmed.includes("rating")
        ? []
        : [() => trakt.rate(movieId, score).map(() => done("rating"))]),
      ...(watchedAt === null || confirmed.includes("watchlist")
        ? []
        : [() => trakt.removeFromWatchlist(movieId).map(() => done("watchlist"))]),
    ];
  };

  const finish = ({ id, movieId, watchedAt, score }: Unsent) => {
    const choice = { movieId, watchedAt, score };
    confirm(choice);
    unsent.change((choices) => choices.filter((other) => other.id !== id));
    channel.postMessage(choice);
  };

  const postpone = (failed: Unsent, isConcerned: (choice: Unsent) => boolean) => {
    const notBeforeMs = Date.now() + Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** failed.failures);
    patch(failed.id, { failedAtMs: Date.now() });
    unsent.change((choices) =>
      choices.map((choice) =>
        isUndoable(choice) || !isConcerned(choice)
          ? choice
          : { ...choice, failures: choice.failures + 1, notBeforeMs },
      ),
    );
  };

  // Reads the choices again before each step: another tab may have sent or forgotten them.
  const sendDue = async (): Promise<void> => {
    if (signal.aborted) return;
    const next = nextOf(unsent.read());
    if (next === undefined) return;
    const [step] = steps(next);
    if (step === undefined) {
      finish(next);
      return sendDue();
    }
    const result = await step();
    if (signal.aborted) return;
    if (result.isOk()) {
      patch(next.id, result.value);
      return sendDue();
    }
    console.error(result.error);
    if (result.error !== "rejected") {
      postpone(next, () => true);
      return;
    }
    postpone(next, ({ movieId }) => movieId === next.movieId);
    return sendDue();
  };

  const send = async () => {
    if (isSending) return;
    isSending = true;
    // Until the pause after the last write is over: the next tab must keep it too, and see what this one has saved.
    const work = () => Promise.race([sendDue().then(trakt.rested), closed]);
    await fromPromise(navigator.locks.request(SENDING, work), (error) => error).orTee(console.error);
    isSending = false;
    plan();
  };

  const plan = () => {
    window.clearTimeout(timer);
    if (isSending || signal.aborted) return;
    const waits = firstOfEachMovie(unsent.store.getState().choices).map((choice) =>
      isDue(choice) ? 0 : choice.notBeforeMs - Date.now(),
    );
    if (waits.length > 0) timer = window.setTimeout(() => void send(), Math.min(...waits));
  };

  const hurry = () =>
    unsent.change((choices) =>
      choices.map((choice) => (choice.failures > 0 ? { ...choice, notBeforeMs: 0 } : choice)),
    );

  const stopWatchingAccess = trakt.access.subscribe((access, before) => {
    if (access.session !== null && before.session === null) hurry();
  });
  const stopWatchingChoices = unsent.store.subscribe(plan);
  window.addEventListener("online", hurry, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") hurry();
    },
    { signal },
  );
  window.addEventListener(
    "storage",
    ({ key }) => {
      if (key === UNSENT || key === null) unsent.read();
    },
    { signal },
  );
  channel.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    if (isChoice(data)) confirm(data);
    unsent.read();
  });
  hurry();

  return () => {
    closing.abort();
    window.clearTimeout(timer);
    stopWatchingAccess();
    stopWatchingChoices();
    channel.close();
  };
};
