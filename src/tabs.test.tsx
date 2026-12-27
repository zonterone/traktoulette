import { act, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { openCard, pass, saved, SECOND, sentPaths, WATCH, watch } from "./test/card";
import { launch } from "./test/launch";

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
