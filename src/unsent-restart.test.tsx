import { beforeEach, expect, test, vi } from "vitest";
import {
  button,
  expectWaiting,
  openCard,
  openLastPick,
  pass,
  RATED_WATCH,
  rateAndWatch,
  saved,
  SECOND,
  sent,
  sentPaths,
  WATCH,
  watch,
} from "./test/card";
import { launch } from "./test/launch";
import { connectButton } from "./test/sign-in";
import { entry } from "./test/trakt";

const MINUTE = 60 * SECOND;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("a choice made just before the app is closed is sent at the next launch, with the moment of the choice", async () => {
  const { trakt, user, close } = await openCard();
  const before = Date.now();
  await watch(user);
  const after = Date.now();
  await pass(2 * SECOND);
  close();
  await pass(MINUTE);
  expect(trakt.writes()).toEqual([]);

  launch("/");
  await pass(5 * SECOND);

  await vi.waitFor(() => expect(sentPaths(trakt)).toEqual(WATCH));
  const [play] = trakt.plays();
  expect(Date.parse(play?.watchedAt ?? "")).toBeGreaterThanOrEqual(before);
  expect(Date.parse(play?.watchedAt ?? "")).toBeLessThanOrEqual(after);
});

test("a choice undone before the app is closed is not sent at the next launch", async () => {
  const { trakt, user, close } = await openCard();
  await watch(user);
  await user.click(button("Undo"));
  close();

  launch("/");
  await pass(20 * SECOND);

  expect(trakt.attempts()).toEqual([]);
});

test.each([
  ["history", []],
  ["ratings", ["history"]],
  ["watchlist/remove", ["history", "ratings"]],
] as const)("after a failure at %s only what Trakt has not confirmed is sent again", async (step, confirmed) => {
  const { trakt, user, close } = await openCard([entry(1), entry(2)]);
  trakt.breakWrite(step);
  await rateAndWatch(user, 8);
  await pass(9 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  expectWaiting("8/10", "Watched");
  expect(button("Spin again")).toBeEnabled();
  expect(sentPaths(trakt)).toEqual(confirmed);

  close();
  trakt.mend();
  const { user: restarted } = launch("/");
  await openLastPick(restarted);
  await pass(5 * SECOND);

  await sent("8/10", "Watched");
  expect(sentPaths(trakt)).toEqual(RATED_WATCH);
});

test("closing the app while the history entry is on its way does not make a second play", async () => {
  const { trakt, user, close } = await openCard([entry(1), entry(2)]);
  const release = trakt.holdAnswers();
  await watch(user);
  await pass(6 * SECOND);
  await vi.waitFor(() => expect(trakt.plays()).toHaveLength(1));

  close();
  release();
  const { user: restarted } = launch("/");
  await openLastPick(restarted);
  await pass(5 * SECOND);

  await sent("Watched");
  expect(trakt.historyReads()).toHaveLength(1);
  expect(sentPaths(trakt)).toEqual(WATCH);
});

test("unsent choices for different movies are all kept over a restart and sent one by one", async () => {
  const { trakt, user, close } = await openCard([entry(1), entry(2), entry(3)]);
  trakt.fail("offline");
  await watch(user);
  await user.click(button("Spin again"));
  await rateAndWatch(user, 7);
  await user.click(button("Spin again"));
  await watch(user);
  await pass(10 * SECOND);
  close();

  trakt.recover();
  launch("/");
  await pass(20 * SECOND);

  await vi.waitFor(() => expect(sentPaths(trakt)).toEqual([...WATCH, ...RATED_WATCH, ...WATCH]));
  expect(new Set(trakt.plays().map(({ id }) => id))).toEqual(new Set([1, 2, 3]));
});

test("when Trakt access ends, the choice waits and goes out after connecting again", async () => {
  const { trakt, user, close } = await openCard();
  trakt.endSession();
  await watch(user);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  expect(trakt.writes()).toEqual([]);
  close();

  const app = launch("/");
  await app.user.click(await connectButton());
  const answer = trakt.approve(await app.left());
  app.close();
  const { user: connected } = launch(answer);
  await openLastPick(connected);
  await pass(5 * SECOND);

  await sent("Watched");
  expect(sentPaths(trakt)).toEqual(WATCH);
});
