import { createStore } from "zustand";
import type { DeviceStore } from "./device";
import type { Trakt } from "./trakt";

export const UNDO_SECONDS = 5;

export type Watch = { movieId: number; watchedAt: string };

type Recording = {
  undoable: { watch: Watch; secondsLeft: number } | null;
  unconfirmed: Watch[];
  confirmedAtMs: Partial<Record<number, number>>;
};

type Options = { device: DeviceStore; trakt: Trakt };

export const createWatchRecorder = ({ device, trakt }: Options) => {
  const recording = createStore<Recording>()(() => ({ undoable: null, unconfirmed: [], confirmedAtMs: {} }));
  let countdown: number | undefined;
  let queue = Promise.resolve();

  const confirm = (watch: Watch) => {
    device.getState().confirmWatched(watch.movieId);
    recording.setState(({ unconfirmed, confirmedAtMs }) => ({
      unconfirmed: unconfirmed.filter((other) => other !== watch),
      confirmedAtMs: { ...confirmedAtMs, [watch.movieId]: Date.now() },
    }));
  };

  const send = (watch: Watch) =>
    trakt
      .addToHistory(watch.movieId, watch.watchedAt)
      .andThen(() => trakt.removeFromWatchlist(watch.movieId))
      .match(
        () => confirm(watch),
        // TODO(#13): say so on the card and send again what Trakt has not confirmed
        (failure) => console.error(failure),
      );

  const sendNow = () => {
    window.clearInterval(countdown);
    const { undoable } = recording.getState();
    if (undoable === null) return;
    const { watch } = undoable;
    recording.setState(({ unconfirmed }) => ({ undoable: null, unconfirmed: [...unconfirmed, watch] }));
    queue = queue.then(() => send(watch));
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

  const record = (watch: Watch) => {
    sendNow();
    recording.setState({ undoable: { watch, secondsLeft: UNDO_SECONDS } });
    countdown = window.setInterval(tick, 1000);
  };

  const undo = () => {
    window.clearInterval(countdown);
    recording.setState({ undoable: null });
  };

  return { recording, record, undo, sendNow };
};

export type WatchRecorder = ReturnType<typeof createWatchRecorder>;
