import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { signIn, spinButton } from "./test/sign-in";
import { comeBackAfter } from "./test/visibility";
import { entry, type FakeTrakt } from "./test/trakt";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const card = () => screen.findByRole("heading", { level: 1, name: /^Movie/ });
const watched = () => screen.getByRole("button", { name: "Watched" });
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const openCard = async (entries = [entry(1)]) => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const trakt = await signIn();
  trakt.fillWatchlist(entries);
  const app = launch("/");
  await app.user.click(await spinButton());
  await card();
  return { trakt, ...app };
};

test("Now is sent as the moment of the choice after 5 seconds, then the movie is taken off the watchlist", async () => {
  const { trakt, user } = await openCard();
  await user.click(watched());
  const before = Date.now();
  await user.click(screen.getByRole("button", { name: "Now" }));
  const after = Date.now();

  await pass(4 * SECOND);
  expect(trakt.writes()).toEqual([]);

  await pass(4 * SECOND);
  await vi.waitFor(() =>
    expect(trakt.writes()).toEqual([
      { path: "history", body: { movies: [{ ids: { trakt: 1 }, watched_at: expect.any(String) }] } },
      { path: "watchlist/remove", body: { movies: [{ ids: { trakt: 1 } }] } },
    ]),
  );
  const [body] = trakt.plays();
  expect(Date.parse(body?.watchedAt ?? "")).toBeGreaterThanOrEqual(before);
  expect(Date.parse(body?.watchedAt ?? "")).toBeLessThanOrEqual(after);
});

const answer = (name: "Now" | "Earlier") => screen.getByRole("button", { name });

test("the message counts down the 5 seconds, and Undo returns everything to how it was", async () => {
  const { trakt, user } = await openCard();
  await user.click(watched());
  await user.click(answer("Now"));

  expect(screen.getByRole("status")).toHaveTextContent("Marked as watchedSends to Trakt in 5 s");
  expect(watched()).toHaveAccessibleDescription("Not on Trakt yet");
  await pass(SECOND);
  expect(screen.getByRole("status")).toHaveTextContent("Sends to Trakt in 4 s");

  await user.click(screen.getByRole("button", { name: "Undo" }));

  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(watched()).toHaveAttribute("aria-pressed", "false");
  expect(watched()).not.toHaveAccessibleDescription();
  await pass(10 * SECOND);
  expect(trakt.writes()).toEqual([]);
});

test("Earlier is sent as the movie's release date", async () => {
  const { trakt, user } = await openCard([entry(1, { released: "2008-07-18", year: 2008 })]);
  await user.click(watched());
  expect(screen.getByRole("dialog", { name: "When watched?" })).toHaveTextContent(
    "Earlier is saved as the release date, 2008.",
  );

  await user.click(answer("Earlier"));
  await pass(6 * SECOND);

  await vi.waitFor(() => expect(trakt.plays()).toEqual([{ id: 1, watchedAt: "2008-07-18T12:00:00.000Z" }]));
});

test("Cancel saves nothing", async () => {
  const { trakt, user } = await openCard();
  await user.click(watched());

  await user.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(watched()).toHaveAttribute("aria-pressed", "false");
  await pass(10 * SECOND);
  expect(trakt.writes()).toEqual([]);
});

const spinAgain = () => screen.getByRole("button", { name: "Spin again" });
const back = () => screen.getByRole("button", { name: "Back to start" });

test.each([
  ["Spin again", (user: UserEvent) => user.click(spinAgain())],
  ["Back", (user: UserEvent) => user.click(back())],
  ["the phone's gesture", () => act(() => window.history.back())],
])("%s sends at once", async (_, leave) => {
  const { trakt, user } = await openCard();
  await user.click(watched());
  await user.click(answer("Now"));

  const chosenAt = Date.now();
  await leave(user);
  await vi.waitFor(() => expect(trakt.plays()).toHaveLength(1));

  expect(Date.now() - chosenAt).toBeLessThan(2 * SECOND);
  await pass(10 * SECOND);
  expect(trakt.writes().map(({ path }) => path)).toEqual(["history", "watchlist/remove"]);
});

test("only when Trakt has confirmed both writes does the button show as sent and the movie leave the pool", async () => {
  const { trakt, user } = await openCard();
  const release = trakt.holdWrites();
  await user.click(watched());
  await user.click(answer("Now"));
  await pass(6 * SECOND);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(watched()).toHaveAccessibleDescription("Not on Trakt yet");
  expect(spinAgain()).toBeEnabled();

  release();
  await vi.waitFor(() => expect(trakt.plays()).toHaveLength(1));
  expect(watched()).toHaveAccessibleDescription("Not on Trakt yet");
  await pass(3 * SECOND);

  await vi.waitFor(() => expect(watched()).not.toHaveAccessibleDescription());
  expect(watched()).toHaveAttribute("aria-pressed", "true");
  expect(spinAgain()).toBeDisabled();

  await user.click(watched());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

const watch = async (user: UserEvent) => {
  await user.click(watched());
  await user.click(answer("Now"));
};

const sent = () =>
  vi.waitFor(() => {
    expect(watched()).toHaveAttribute("aria-pressed", "true");
    expect(watched()).not.toHaveAccessibleDescription();
  });

const lastPick = () => screen.findByRole("button", { name: /^Last pick/ });

test("a sent movie is gone from the number on Spin and still shown as watched from the last pick, also after a restart", async () => {
  const { user, close } = await openCard([entry(1), entry(2), entry(3)]);
  await watch(user);
  await pass(8 * SECOND);
  await sent();

  await user.click(back());
  expect(await screen.findByRole("button", { name: "Spin (2)" })).toBeVisible();
  await user.click(await lastPick());
  await card();
  await sent();

  close();
  const restarted = launch("/");
  await restarted.user.click(await lastPick());
  await card();
  await sent();

  await restarted.user.click(spinAgain());
  expect(watched()).toHaveAttribute("aria-pressed", "false");
});

test.each([
  ["Trakt is down", (trakt: FakeTrakt) => trakt.fail("overloaded")],
  ["there is no connection", (trakt: FakeTrakt) => trakt.fail("offline")],
  ["the history entry fails", (trakt: FakeTrakt) => trakt.breakWrite("history")],
  ["the removal from the watchlist fails", (trakt: FakeTrakt) => trakt.breakWrite("watchlist/remove")],
  ["Trakt does not know the movie", (trakt: FakeTrakt) => trakt.forgetMovie(1)],
])("when %s the movie is not shown as sent and stays in the pool", async (_, breakTrakt) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { trakt, user } = await openCard();
  breakTrakt(trakt);

  await watch(user);
  await pass(15 * SECOND);

  expect(watched()).toHaveAccessibleDescription("Not on Trakt yet");
  expect(spinAgain()).toBeEnabled();
});

test("movies marked one after another are written one by one, each in full", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2)]);
  const release = trakt.holdWrites();
  await watch(user);
  await user.click(spinAgain());
  await watch(user);
  await user.click(spinAgain());
  release();
  await pass(10 * SECOND);

  await vi.waitFor(() => expect(trakt.writes()).toHaveLength(4));
  expect(trakt.writes().map(({ path }) => path)).toEqual([
    "history",
    "watchlist/remove",
    "history",
    "watchlist/remove",
  ]);
  expect(new Set(trakt.plays().map(({ id }) => id))).toEqual(new Set([1, 2]));
});

test("a watchlist read before the removal does not bring the movie back, adding it again does", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2)]);
  const chosen = (await card()).textContent === "Movie 1" ? 1 : 2;
  await watch(user);
  await pass(8 * SECOND);
  await sent();

  trakt.fillWatchlist([entry(1), entry(2)]);
  comeBackAfter(6 * MINUTE);
  await pass(SECOND);
  await user.click(back());
  expect(await screen.findByRole("button", { name: "Spin (1)" })).toBeVisible();

  const again = { ...entry(chosen), listed_at: new Date(Date.now() + SECOND).toISOString() };
  trakt.fillWatchlist([entry(3 - chosen), again]);
  comeBackAfter(6 * MINUTE);
  expect(await screen.findByRole("button", { name: "Spin (2)" })).toBeVisible();
});

test("a write Trakt refuses with an old token goes out once with a new one", async () => {
  const { trakt, user } = await openCard();
  trakt.dropAccessToken(401);

  await watch(user);
  await pass(8 * SECOND);

  await sent();
  expect(trakt.renewals()).toBe(1);
  expect(trakt.plays()).toHaveLength(1);
});

test("without a connection Spin again does not send the choice, and it can still be undone", async () => {
  const { trakt, user, close } = await openCard();
  close();
  trakt.fail("offline");
  launch("/");
  await screen.findByRole("button", { name: "Try again" });
  await user.click(await lastPick());
  await card();
  await watch(user);

  expect(spinAgain()).toBeDisabled();
  await user.click(spinAgain());

  expect(screen.getByRole("status")).toHaveTextContent("Marked as watched");
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(watched()).toHaveAttribute("aria-pressed", "false");
});
