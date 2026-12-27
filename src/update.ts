import { fromPromise } from "neverthrow";
import { SESSION } from "./trakt";

const TAKEOVER_MS = 3000;

// The reload that follows must not cut off a token renewal: Trakt accepts a refresh token only once.
const apply = (waiting: ServiceWorker) =>
  navigator.locks.request(
    SESSION,
    () =>
      new Promise<void>((resolve) => {
        waiting.postMessage("activate");
        setTimeout(resolve, TAKEOVER_MS);
      }),
  );

export const keepUpdated = async (container: ServiceWorkerContainer, start: () => void) => {
  let isControlled = container.controller !== null;
  container.addEventListener("controllerchange", () => {
    if (isControlled) window.location.reload();
    isControlled = true;
  });

  const known = (await fromPromise(container.getRegistration(), (error) => error)).unwrapOr(undefined);
  if (known?.waiting) await apply(known.waiting);
  start();

  const registered = await fromPromise(
    container.register("/sw.js", { updateViaCache: "none" }),
    (error) => error,
  ).orTee(console.error);
  if (registered.isErr()) return;
  const registration = registered.value;

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (registration.waiting !== null) {
      void apply(registration.waiting);
      return;
    }
    void fromPromise(registration.update(), (error) => error).orTee(console.error);
  });
};
