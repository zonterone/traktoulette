import { createMemoryHistory } from "@tanstack/react-router";
import { act, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { openCard, pass, saved, SECOND, sentPaths, WATCH, watch } from "./test/card";
import { launch } from "./test/launch";
import { CLIENT_ID } from "./test/owner";
import { connectButton, signIn } from "./test/sign-in";
import { entry } from "./test/trakt";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const watchedIn = (tab: HTMLElement) => within(tab).getByRole("button", { name: "Watched" });
const expectWaitingIn = (tab: HTMLElement) =>
  expect(watchedIn(tab)).toHaveAccessibleDescription("Not on Trakt yet");

test("two open tabs send a choice once, and both show it as sent", async () => {
  const { trakt, user, container } = await openCard();
  trakt.fail("offline");
  await watch(user);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  const other = launch("/movie");
  await vi.waitFor(() => expectWaitingIn(other.container));

  trakt.recover();
  act(() => void window.dispatchEvent(new Event("online")));
  await pass(20 * SECOND);

  await vi.waitFor(() => {
    for (const tab of [container, other.container]) {
      expect(watchedIn(tab)).toHaveAttribute("aria-pressed", "true");
      expect(watchedIn(tab)).not.toHaveAccessibleDescription();
    }
  });
  expect(sentPaths(trakt)).toEqual(WATCH);
});

test("another open tab leaves a choice alone while it can be undone", async () => {
  const { trakt, user, container } = await openCard();
  await watch(user);
  launch("/movie");
  await pass(4 * SECOND);
  await user.click(within(container).getByRole("button", { name: "Undo" }));
  await pass(20 * SECOND);

  expect(trakt.attempts()).toEqual([]);
});

test("a choice made in a tab that is closed is sent by the one still open", async () => {
  const { trakt, user, close } = await openCard();
  await watch(user);
  launch("/movie");
  close();
  await pass(10 * SECOND);

  await vi.waitFor(() => expect(sentPaths(trakt)).toEqual(WATCH));
});

const signInWithThree = async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2), entry(3)]);
  vi.spyOn(Math, "random").mockReturnValue(0);
};

const openTab = async () => {
  const { user, container, close } = launch("/", createMemoryHistory());
  const tab = within(container);
  await tab.findByRole("button", { name: "Spin (3)" });
  return {
    user,
    tab,
    close,
    spin: async () => {
      await user.click(tab.getByRole("button", { name: "Spin (3)" }));
      await tab.findByRole("heading", { name: /^Movie/ });
    },
    tapFilter: async () => {
      await user.click(tab.getByRole("button", { name: "Minimum Trakt rating: anything" }));
      await user.click(tab.getByRole("button", { name: "50%" }));
    },
  };
};

test("a filter tapped in another open tab keeps the last pick of this one", async () => {
  await signInWithThree();
  const other = await openTab();
  const { spin, close } = await openTab();
  await spin();

  await other.tapFilter();
  other.close();
  close();
  launch("/");

  expect(await screen.findByRole("button", { name: "Last pick Movie 1" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Minimum Trakt rating: 50%+" })).toBeVisible();
});

test("a spin in another open tab goes on with the round of this one", async () => {
  await signInWithThree();
  const other = await openTab();
  const { spin } = await openTab();
  await spin();

  await other.spin();

  expect(other.tab.getByRole("heading", { name: "Movie 2" })).toBeVisible();
});

test("a filter tapped in another open tab does not bring back the old client ID and the last pick", async () => {
  await signInWithThree();
  const other = await openTab();
  await other.spin();
  await other.user.click(other.tab.getByRole("button", { name: "Back to start" }));
  const { user, tab, close } = await openTab();
  await user.click(tab.getByRole("button", { name: "Settings" }));
  await user.click(await tab.findByRole("button", { name: `Client ID ${CLIENT_ID}` }));
  await user.type(await tab.findByRole("textbox", { name: "Client ID" }), "0");
  await user.click(tab.getByRole("button", { name: "Save and sign out" }));
  await tab.findByRole("button", { name: "Connect" });

  await other.tapFilter();
  other.close();
  close();
  const restarted = launch("/movie");

  await restarted.user.click(await connectButton());
  expect((await restarted.left()).searchParams.get("client_id")).toBe(`${CLIENT_ID}0`);
  expect(window.location.pathname).toBe("/");
});

test("a watch sent from another open tab marks its own movie, not the last pick of this one", async () => {
  await signInWithThree();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const other = await openTab();
  await other.spin();
  await other.user.click(other.tab.getByRole("button", { name: "Watched" }));
  await other.user.click(other.tab.getByRole("button", { name: "Now" }));
  const { spin, tab } = await openTab();
  await spin();
  await pass(10 * SECOND);

  await vi.waitFor(() => {
    expect(other.tab.getByRole("button", { name: "Watched" })).toHaveAttribute("aria-pressed", "true");
    expect(other.tab.getByRole("button", { name: "Watched" })).not.toHaveAccessibleDescription();
  });
  expect(other.tab.getByRole("heading", { name: "Movie 1" })).toBeVisible();
  expect(tab.getByRole("heading", { name: "Movie 2" })).toBeVisible();
  expect(tab.getByRole("button", { name: "Watched" })).toHaveAttribute("aria-pressed", "false");
  launch("/");
  expect(await screen.findByRole("button", { name: "Last pick Movie 2" })).toBeVisible();
});
