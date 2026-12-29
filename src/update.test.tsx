import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { button, openCard, pass, SECOND, watch } from "./test/card";
import { launch } from "./test/launch";
import { signIn, spinButton } from "./test/sign-in";
import { comeBackAfter } from "./test/visibility";
import { keepUpdated } from "./update";

const waitingVersion = () => {
  const activate = vi.fn<(message: string) => void>();
  const registration = Object.assign(new EventTarget(), {
    waiting: { postMessage: activate },
    installing: null,
    update: async () => {},
  });
  const container = Object.assign(new EventTarget(), {
    controller: {},
    getRegistration: async () => undefined,
    register: async () => registration,
  });
  Object.defineProperty(navigator, "serviceWorker", { value: container, configurable: true });
  return { activate, registration, container };
};

test("a new version waits while a choice can be undone, and is applied on a later return", async () => {
  const { activate } = waitingVersion();
  const { trakt, user } = await openCard();
  await keepUpdated(navigator.serviceWorker, () => {});
  await watch(user);

  comeBackAfter(SECOND);
  await pass(SECOND);
  expect(activate).not.toHaveBeenCalled();
  await user.click(button("Undo"));
  expect(button("Watched")).toHaveAttribute("aria-pressed", "false");

  comeBackAfter(SECOND);
  await vi.waitFor(() => expect(activate).toHaveBeenCalledWith("activate"));
  await pass(10 * SECOND);
  expect(trakt.attempts()).toEqual([]);
});

test("the app opens even when a waiting version cannot be applied", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { container, registration } = waitingVersion();
  await signIn();
  Object.assign(container, { getRegistration: async () => registration });
  vi.spyOn(navigator.locks, "request").mockRejectedValue(new Error("no locks"));

  void keepUpdated(navigator.serviceWorker, () => void launch("/"));

  expect(await spinButton()).toBeVisible();
  expect(screen.getByText("Traktoulette")).toBeVisible();
});

const downloadedVersion = () => {
  const { activate, registration } = waitingVersion();
  const worker = Object.assign(new EventTarget(), { postMessage: activate });
  Object.assign(registration, { waiting: null });
  const download = async () => {
    Object.assign(registration, { installing: worker });
    registration.dispatchEvent(new Event("updatefound"));
    Object.assign(registration, { installing: null, waiting: worker });
    worker.dispatchEvent(new Event("statechange"));
    await pass(10 * SECOND);
  };
  return { activate, download };
};

test("a version downloaded before the first tap is applied at once", async () => {
  const { activate, download } = downloadedVersion();
  await openCard();
  await keepUpdated(navigator.serviceWorker, () => {});

  await download();
  expect(activate).toHaveBeenCalledWith("activate");
});

test("a version downloaded after a tap is applied on the next return", async () => {
  const { activate, download } = downloadedVersion();
  const { user } = await openCard();
  await keepUpdated(navigator.serviceWorker, () => {});
  await user.click(button("Rate"));

  await download();
  expect(activate).not.toHaveBeenCalled();

  comeBackAfter(SECOND);
  await pass(10 * SECOND);
  expect(activate).toHaveBeenCalledWith("activate");
});
