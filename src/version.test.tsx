import { screen } from "@testing-library/react";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { button, pass, SECOND } from "./test/card";
import { launch } from "./test/launch";
import { signIn } from "./test/sign-in";

const showVersion = () => {
  const meta = document.createElement("meta");
  Object.assign(meta, { name: "version", content: "14bc06624369" });
  document.head.append(meta);
  onTestFinished(() => meta.remove());
};

const site = ({ isInstalled = true } = {}) => {
  const activate = vi.fn<(message: string) => void>();
  const worker = Object.assign(new EventTarget(), { state: "installing", postMessage: activate });
  const registration = {
    active: isInstalled ? {} : null,
    installing: isInstalled ? null : worker,
    waiting: null,
    update: async () => {},
  };
  const container = { register: async () => registration };
  Object.defineProperty(navigator, "serviceWorker", { value: container, configurable: true });
  const finish = (state: "installed" | "redundant") => {
    Object.assign(registration, { installing: null, waiting: state === "installed" ? worker : null });
    Object.assign(worker, { state });
    worker.dispatchEvent(new Event("statechange"));
  };
  const publish = () =>
    Object.assign(registration, {
      update: async () => void Object.assign(registration, { installing: worker }),
    });
  const goOffline = () =>
    Object.assign(registration, { update: () => Promise.reject(new TypeError("Script load failed")) });
  return { activate, publish, finish, goOffline };
};

const openSettings = async () => {
  showVersion();
  await signIn();
  const { user } = launch("/settings");
  expect(await screen.findByText("Version 14bc06624369")).toBeVisible();
  return user;
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

test("Settings show the running version, and a check says when it is the latest", async () => {
  site();
  const user = await openSettings();

  await user.click(button("Check"));

  expect(await screen.findByText("Up to date")).toBeVisible();
});

test("a new version found by a check is applied at once", async () => {
  const { activate, publish, finish } = site();
  const user = await openSettings();
  publish();

  await user.click(button("Check"));
  expect(await screen.findByText("Checking")).toBeVisible();
  expect(activate).not.toHaveBeenCalled();
  finish("installed");

  await vi.waitFor(() => expect(activate).toHaveBeenCalledWith("activate"));
  await pass(10 * SECOND);
  expect(screen.getByText("Updates at the next launch")).toBeVisible();
});

test("a check without a connection says so, and can be repeated", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { goOffline, publish, finish } = site();
  const user = await openSettings();
  goOffline();

  await user.click(button("Check"));
  expect(await screen.findByText("Can’t reach the site")).toBeVisible();

  publish();
  await user.click(button("Check"));
  finish("redundant");
  expect(await screen.findByText("The update didn’t install")).toBeVisible();
});

test("a first installation that fails is reported too", async () => {
  const { finish, goOffline } = site({ isInstalled: false });
  const user = await openSettings();
  goOffline();

  await user.click(button("Check"));
  finish("redundant");

  expect(await screen.findByText("The update didn’t install")).toBeVisible();
});
