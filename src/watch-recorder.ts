import { createStore } from "zustand";
import type { Choice } from "./choice";
import type { DeviceStore } from "./device";
import type { Trakt } from "./trakt";

export const UNDO_SECONDS = 5;

type Recording = {
  undoable: { choice: Choice; secondsLeft: number } | null;
  unconfirmed: Choice[];
  confirmedAtMs: Partial<Record<number, number>>;
};

const NOTHING: Recording = { undoable: null, unconfirmed: [], confirmedAtMs: {} };

type Options = { device: DeviceStore; trakt: Trakt };

export const createWatchRecorder = ({ device, trakt }: Options) => {
  const recording = createStore<Recording>()(() => NOTHING);
  let countdown: number | undefined;
  let queue = Promise.resolve();

  // Signing out forgets choices whose writes are still queued: they must not reach the next account.
  const isForgotten = (choice: Choice) => !recording.getState().unconfirmed.includes(choice);

  const confirm = (choice: Choice) => {
    if (isForgotten(choice)) return;
    device.getState().confirmChoice(choice);
    recording.setState(({ unconfirmed, confirmedAtMs }) => ({
      unconfirmed: unconfirmed.filter((other) => other !== choice),
      confirmedAtMs:
        choice.watchedAt === null ? confirmedAtMs : { ...confirmedAtMs, [choice.movieId]: Date.now() },
    }));
  };

  const steps = ({ movieId, watchedAt, score }: Choice) => [
    ...(watchedAt === null ? [] : [() => trakt.addToHistory(movieId, watchedAt)]),
    ...(score === null ? [] : [() => trakt.rate(movieId, score)]),
    ...(watchedAt === null ? [] : [() => trakt.removeFromWatchlist(movieId)]),
  ];

  const send = async (choice: Choice) => {
    for (const step of steps(choice)) {
      if (isForgotten(choice)) return;
      const result = await step();
      if (result.isErr()) {
        // TODO(#13): say so on the card and send again what Trakt has not confirmed
        console.error(result.error);
        return;
      }
    }
    confirm(choice);
  };

  const sendNow = () => {
    window.clearInterval(countdown);
    const { undoable } = recording.getState();
    if (undoable === null) return;
    const { choice } = undoable;
    recording.setState(({ unconfirmed }) => ({ undoable: null, unconfirmed: [...unconfirmed, choice] }));
    queue = queue.then(() => send(choice));
  };

  const tick = () => {
    const { undoable } = recording.getState();
    if (undoable === null) return;
    if (undoable.secondsLeft === 1) {
      sendNow();
      return;
    }
    recording.setState({ undoable: { ...undoable, secondsLeft: undoable.secondsLeft - 1 } });
  };

  const together = (earlier: Choice, later: Choice) => ({
    movieId: later.movieId,
    watchedAt: earlier.watchedAt ?? later.watchedAt,
    score: later.score ?? earlier.score,
  });

  const start = (choice: Choice) => {
    window.clearInterval(countdown);
    recording.setState({ undoable: { choice, secondsLeft: UNDO_SECONDS } });
    countdown = window.setInterval(tick, 1000);
  };

  const record = (choice: Choice) => {
    const { undoable } = recording.getState();
    if (undoable?.choice.movieId === choice.movieId) {
      start(together(undoable.choice, choice));
      return;
    }
    sendNow();
    start(choice);
  };

  const undo = () => {
    window.clearInterval(countdown);
    recording.setState({ undoable: null });
  };

  const forget = () => {
    window.clearInterval(countdown);
    recording.setState(NOTHING);
  };

  return { recording, record, undo, sendNow, forget };
};

export type WatchRecorder = ReturnType<typeof createWatchRecorder>;
