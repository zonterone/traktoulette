import { createStore } from "zustand";
import type { Choice } from "./choice";
import type { DeviceStore } from "./device";
import { keepSending } from "./sender";
import type { Trakt } from "./trakt";
import { createUnsent } from "./unsent";

export const UNDO_SECONDS = 5;

// A tab may see an Undo made in another one a moment late.
const TAKEOVER_MS = 1000;

type Recording = {
  undoable: { id: string; choice: Choice; endsAtMs: number; secondsLeft: number } | null;
  confirmedAtMs: Partial<Record<number, number>>;
};

const NOTHING: Recording = { undoable: null, confirmedAtMs: {} };

type Options = { device: DeviceStore; trakt: Trakt };

export const createWatchRecorder = ({ device, trakt }: Options) => {
  const recording = createStore<Recording>()(() => NOTHING);
  const unsent = createUnsent();
  let countdown: number | undefined;

  const confirm = (choice: Choice) => {
    device.getState().confirmChoice(choice);
    if (choice.watchedAt === null) return;
    recording.setState(({ confirmedAtMs }) => ({
      confirmedAtMs: { ...confirmedAtMs, [choice.movieId]: Date.now() },
    }));
  };

  const run = () => {
    const stop = keepSending({ unsent, trakt, confirm });
    return () => {
      window.clearInterval(countdown);
      stop();
    };
  };

  const sendNow = () => {
    window.clearInterval(countdown);
    const { undoable } = recording.getState();
    if (undoable === null) return;
    recording.setState({ undoable: null });
    unsent.change((choices) =>
      choices.map((choice) =>
        choice.id === undoable.id || choice.failures > 0 ? { ...choice, notBeforeMs: 0 } : choice,
      ),
    );
  };

  const tick = () => {
    const { undoable } = recording.getState();
    if (undoable === null) return;
    const secondsLeft = Math.round((undoable.endsAtMs - Date.now()) / 1000);
    if (secondsLeft <= 0) {
      sendNow();
      return;
    }
    recording.setState({ undoable: { ...undoable, secondsLeft } });
  };

  const together = (earlier: Choice, later: Choice): Choice =>
    later.watchedAt === null
      ? { ...earlier, score: later.score }
      : { ...later, watchedAt: earlier.watchedAt ?? later.watchedAt, score: later.score ?? earlier.score };

  const start = (id: string, choice: Choice) => {
    window.clearInterval(countdown);
    const endsAtMs = Date.now() + UNDO_SECONDS * 1000;
    unsent.change((choices) => [
      ...choices.filter((other) => other.id !== id),
      { ...choice, id, confirmed: [], isPlayTried: false, failures: 0, notBeforeMs: endsAtMs + TAKEOVER_MS },
    ]);
    recording.setState({ undoable: { id, choice, endsAtMs, secondsLeft: UNDO_SECONDS } });
    countdown = window.setInterval(tick, 1000);
  };

  const record = (choice: Choice) => {
    const { undoable } = recording.getState();
    if (undoable?.choice.movieId === choice.movieId && Date.now() < undoable.endsAtMs) {
      start(undoable.id, together(undoable.choice, choice));
      return;
    }
    sendNow();
    start(crypto.randomUUID(), choice);
  };

  const undo = () => {
    const { undoable } = recording.getState();
    if (undoable === null) return;
    // The timer of a tab in the background runs late, and another tab may have sent the choice by now.
    if (Date.now() >= undoable.endsAtMs) {
      sendNow();
      return;
    }
    window.clearInterval(countdown);
    recording.setState({ undoable: null });
    unsent.change((choices) => choices.filter(({ id }) => id !== undoable.id));
  };

  const retry = () =>
    unsent.change((choices) =>
      choices.map((choice) => (choice.failures > 0 ? { ...choice, failures: 0, notBeforeMs: 0 } : choice)),
    );

  const forget = () => {
    window.clearInterval(countdown);
    recording.setState(NOTHING);
    unsent.change(() => []);
  };

  return { recording, unsent: unsent.store, run, record, undo, sendNow, retry, forget };
};

export type WatchRecorder = ReturnType<typeof createWatchRecorder>;
