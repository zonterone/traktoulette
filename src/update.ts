import { fromAsyncThrowable, fromPromise } from "neverthrow";
import { SESSION } from "./trakt";
import { isUndoOpen } from "./unsent";

const ACTIVATION_MS = 3000;

// The reload that follows must not cut off an Undo, or a token renewal: Trakt accepts a refresh token only once.
const apply = fromAsyncThrowable(
  (waiting: ServiceWorker) =>
    navigator.locks.request(SESSION, async () => {
      if (isUndoOpen()) return;
      waiting.postMessage("activate");
      await new Promise((resolve) => setTimeout(resolve, ACTIVATION_MS));
    }),
  (error) => error,
);

const register = (container: ServiceWorkerContainer) => container.register("/sw.js", { updateViaCache: "none" });

const find = fromAsyncThrowable(
  async (container: ServiceWorkerContainer) => {
    const registration = await register(container);
    // While the first version is still installing there is nothing to update, and update() may reject.
    if (registration.active !== null) await registration.update();
    return { registration, incoming: registration.installing };
  },
  (error) => error,
);

const installed = (worker: ServiceWorker) =>
  new Promise<boolean>((resolve) => {
    const look = () => {
      if (worker.state !== "installing") resolve(worker.state !== "redundant");
    };
    worker.addEventListener("statechange", look);
    look();
  });

export const checkForUpdate = async (container: ServiceWorkerContainer) => {
  const found = await find(container).orTee(console.error);
  if (found.isErr()) return "unreachable";
  const { registration, incoming } = found.value;
  if (incoming !== null && !(await installed(incoming))) return "broken";
  if (registration.waiting === null) return "latest";
  await apply(registration.waiting).orTee(console.error);
  return "postponed";
};

export const keepUpdated = async (container: ServiceWorkerContainer, start: () => void) => {
  let isControlled = container.controller !== null;
  let isTouched = false;
  container.addEventListener("controllerchange", () => {
    if (isControlled) window.location.reload();
    isControlled = true;
  });

  const touch = () => {
    isTouched = true;
  };
  document.addEventListener("pointerdown", touch, { capture: true });
  document.addEventListener("keydown", touch, { capture: true });

  const known = (await fromPromise(container.getRegistration(), (error) => error)).unwrapOr(undefined);
  const waiting = known?.waiting ?? null;
  if (waiting !== null) await apply(waiting).orTee(console.error);
  start();

  const registered = await fromPromise(register(container), (error) => error).orTee(console.error);
  if (registered.isErr()) return;
  const registration = registered.value;

  const applyUntouched = () => {
    if (registration.waiting === null || !isControlled || isTouched) return;
    void apply(registration.waiting).orTee(console.error);
  };
  const follow = () => registration.installing?.addEventListener("statechange", applyUntouched);
  registration.addEventListener("updatefound", follow);
  follow();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    isTouched = false;
    if (registration.waiting !== null) {
      void apply(registration.waiting).orTee(console.error);
      return;
    }
    void fromPromise(registration.update(), (error) => error).orTee(console.error);
  });
};
