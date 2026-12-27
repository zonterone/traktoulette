import { screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import {
  button,
  card,
  expectWaiting,
  openCard,
  pass,
  rate,
  RATED_WATCH,
  rateAndWatch,
  saved,
  SECOND,
  sent,
  sentPaths,
  WATCH,
  watch,
} from "./test/card";
import { entry, type FakeTrakt } from "./test/trakt";
import { comeBackAfter } from "./test/visibility";

const MINUTE = 60 * SECOND;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test.each([
  ["Trakt is down", (trakt: FakeTrakt) => trakt.fail("overloaded")],
  ["there is no connection", (trakt: FakeTrakt) => trakt.fail("offline")],
])("when %s the card says the choice is on the phone, and Try again sends it", async (_, breakTrakt) => {
  const { trakt, user } = await openCard();
  breakTrakt(trakt);
  await rateAndWatch(user, 8);
  await pass(4 * SECOND);
  expect(saved()).not.toBeInTheDocument();

  await pass(3 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  expect(screen.getByText("Not on Trakt yet. Sends when the app is open and online.")).toBeVisible();
  expectWaiting("8/10", "Watched");
  expect(button("Spin again")).toBeEnabled();

  trakt.recover();
  await user.click(button("Try again"));
  await pass(5 * SECOND);

  await sent("8/10", "Watched");
  expect(saved()).not.toBeInTheDocument();
  expect(sentPaths(trakt)).toEqual(RATED_WATCH);
});

test("the app tries again by itself, less and less often", async () => {
  const { trakt, user } = await openCard();
  trakt.breakWrite("watchlist/remove");
  await watch(user);
  await pass(10 * MINUTE);
  const tries = trakt.attempts().length;
  expect(tries).toBeGreaterThan(4);
  expect(tries).toBeLessThan(10);

  trakt.mend();
  await pass(6 * MINUTE);

  await sent("Watched");
  expect(sentPaths(trakt)).toEqual(WATCH);
});

test.each([
  ["the connection is back", () => void window.dispatchEvent(new Event("online"))],
  ["the owner returns to the app", () => comeBackAfter(SECOND)],
])("the choice is sent as soon as %s", async (_, comeBack) => {
  const { trakt, user } = await openCard();
  trakt.fail("offline");
  await watch(user);
  await pass(3 * MINUTE);
  trakt.recover();

  comeBack();
  await pass(4 * SECOND);

  await sent("Watched");
  expect(trakt.plays()).toHaveLength(1);
});

test("when Trakt limits writes, nothing is sent before the time it asks for, even on Try again", async () => {
  const { trakt, user } = await openCard();
  trakt.limitWrites(120);
  await watch(user);
  await pass(10 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());

  await user.click(button("Try again"));
  await pass(90 * SECOND);
  expect(trakt.attempts()).toEqual(["history"]);

  await pass(6 * MINUTE);
  await sent("Watched");
  expect(trakt.plays()).toHaveLength(1);
});

test("when the answer to the history entry is lost, the movie's history is checked and no second play is made", async () => {
  const { trakt, user } = await openCard();
  trakt.loseAnswer("history");
  await watch(user);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  expect(trakt.plays()).toHaveLength(1);

  trakt.mend();
  await pass(20 * SECOND);

  await sent("Watched");
  expect(trakt.historyReads()).toEqual([1]);
  expect(trakt.plays()).toHaveLength(1);
  expect(sentPaths(trakt)).toEqual(WATCH);
});

test("when the history entry did not arrive, it is sent again with the moment of the choice", async () => {
  const { trakt, user } = await openCard();
  trakt.fail("offline");
  const before = Date.now();
  await watch(user);
  const after = Date.now();
  await pass(3 * MINUTE);

  trakt.recover();
  await pass(6 * MINUTE);

  await sent("Watched");
  expect(trakt.plays()).toHaveLength(1);
  const [play] = trakt.plays();
  expect(Date.parse(play?.watchedAt ?? "")).toBeGreaterThanOrEqual(before);
  expect(Date.parse(play?.watchedAt ?? "")).toBeLessThanOrEqual(after);
});

test("a movie Trakt does not know does not hold up the others", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2)]);
  trakt.forgetMovie((await card()).textContent === "Movie 1" ? 1 : 2);
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  await user.click(button("Spin again"));
  await pass(10 * SECOND);

  await vi.waitFor(() => expect(trakt.plays()).toHaveLength(1));
  expect(sentPaths(trakt).filter((path) => path === "watchlist/remove")).toHaveLength(1);
});

const shownId = async () => Number((await card()).textContent.replace("Movie ", ""));

test("a movie that Trakt always fails on does not hold up one marked after it", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2)]);
  const failing = await shownId();
  trakt.breakMovie(failing);
  await watch(user);
  await pass(8 * SECOND);
  await user.click(button("Spin again"));
  await watch(user);
  await pass(10 * SECOND);

  await sent("Watched");
  expect(trakt.plays().map(({ id }) => id)).toEqual([3 - failing]);
});

test("after an outage a movie that Trakt always fails on lets the others through", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2), entry(3)]);
  const failing = await shownId();
  trakt.fail("offline");
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  await pass(MINUTE);

  trakt.breakMovie(failing);
  trakt.recover();
  await pass(10 * MINUTE);

  const others = [1, 2, 3].filter((id) => id !== failing);
  expect(trakt.plays().map(({ id }) => id).toSorted()).toEqual(others);
});

test("while Trakt is down, more unsent choices do not mean more requests", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2), entry(3)]);
  trakt.breakWrite("history");
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  await pass(10 * SECOND);
  const before = trakt.attempts().length;
  await pass(10 * MINUTE);

  expect(trakt.attempts().length - before).toBeLessThan(10);
});

test("a failed choice does not cut short the 5 seconds of the next one", async () => {
  const { trakt, user } = await openCard([entry(1), entry(2)]);
  trakt.breakWrite("history");
  await watch(user);
  await user.click(button("Spin again"));
  await watch(user);
  window.dispatchEvent(new Event("online"));
  await pass(1.2 * SECOND);
  expect(trakt.attempts()).toEqual(["history", "history"]);

  trakt.mend();
  window.dispatchEvent(new Event("online"));
  await pass(3.3 * SECOND);
  await user.click(button("Undo"));
  await pass(20 * SECOND);

  expect(sentPaths(trakt)).toEqual(WATCH);
});

test("a score picked after a failed watch goes out after it, and the newest score is the last one", async () => {
  const { trakt, user } = await openCard();
  trakt.breakWrite("history");
  await rateAndWatch(user, 8);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());

  await rate(user, "8/10", 9);
  expect(saved()).not.toBeInTheDocument();
  expect(screen.getByText("Score is now 9/10")).toBeVisible();
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  expect(trakt.writes()).toEqual([]);

  trakt.mend();
  await user.click(button("Try again"));
  await pass(10 * SECOND);

  await sent("9/10", "Watched");
  expect(sentPaths(trakt)).toEqual([...RATED_WATCH, "ratings"]);
  expect(trakt.writes().at(-1)?.body).toEqual({ movies: [{ ids: { trakt: 1 }, rating: 9 }] });
});
