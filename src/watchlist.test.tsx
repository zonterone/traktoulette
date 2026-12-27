import { act, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { connectButton, signIn } from "./test/sign-in";
import { entry } from "./test/trakt";

const MINUTE = 60 * 1000;

const entries = (count: number) => Array.from({ length: count }, (_, index) => entry(index + 1));

const spin = (size: number) => screen.findByRole("button", { name: `Spin (${size})` });
const tryAgain = () => screen.findByRole("button", { name: "Try again" });

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

const comeBackAfter = (time: number) => {
  const visibility = vi.spyOn(document, "visibilityState", "get");
  const show = (state: DocumentVisibilityState) => {
    visibility.mockReturnValue(state);
    act(() => void document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
  };
  show("hidden");
  vi.setSystemTime(Date.now() + time);
  show("visible");
};

test("Start counts the whole watchlist, however many pages it takes", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(entries(612));

  launch("/");

  expect(await spin(612)).toBeVisible();
});

test("a watchlist whose length Trakt does not tell is loaded to the end", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(entries(260));
  trakt.leaveOutPageCount();

  launch("/");

  expect(await spin(260)).toBeVisible();
});

test("only released movies count: no shows, seasons, episodes, undated or upcoming movies", async () => {
  const trakt = await signIn();
  vi.setSystemTime(new Date(2026, 11, 27, 12));
  trakt.fillWatchlist([
    entry(1, { released: "2026-12-27" }),
    entry(2, { released: "2026-12-28" }),
    entry(3, { released: null }),
    { ...entry(4), type: "show", movie: undefined, show: entry(4).movie },
    { ...entry(5), type: "season", movie: undefined, show: entry(5).movie, season: { number: 1 } },
    { ...entry(6), type: "episode", movie: undefined, show: entry(6).movie, episode: { number: 1 } },
  ]);

  launch("/");

  expect(await spin(1)).toBeVisible();
});

test("odd entries from Trakt do not break the watchlist, and a movie sent twice counts once", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([
    null,
    "movie",
    { type: "movie" },
    { type: "movie", movie: { title: "No IDs", released: "2020-05-01" } },
    { type: "movie", movie: { title: "Bare", ids: { trakt: 1 }, released: "2020-05-01" } },
    entry(2, { runtime: "long", genres: "drama", images: { poster: null }, trailer: 5, rating: {} }),
    entry(3, { images: [], votes: null, year: "2020", overview: null }),
    entry(3),
  ]);

  launch("/");

  expect(await spin(3)).toBeVisible();
});

test("while the first load runs the button reads Loading and is off", async () => {
  const trakt = await signIn();
  const release = trakt.holdWatchlist();

  launch("/");

  expect(await screen.findByRole("button", { name: "Loading" })).toBeDisabled();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  release();
  expect(await spin(1)).toBeVisible();
});

test.each(["offline", "overloaded"] as const)("when Trakt is %s Start says so, and trying again works", async (reason) => {
  const trakt = await signIn();
  trakt.fail(reason);
  const { user } = launch("/");

  const again = await tryAgain();
  expect(screen.getByRole("status")).toHaveTextContent("Can’t load your watchlistCheck your connection.");

  trakt.recover();
  await user.click(again);

  expect(await spin(1)).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test.each([
  ["an empty watchlist", []],
  ["a watchlist without a released movie", [entry(1, { released: "2999-01-01" }), entry(2, { released: null })]],
])("%s has its own message, and trying again finds new movies", async (_, watchlist) => {
  const trakt = await signIn();
  trakt.fillWatchlist(watchlist);
  const { user } = launch("/");

  const again = await tryAgain();
  expect(screen.getByRole("status")).toHaveTextContent("Your watchlist is emptyAdd movies to it on Trakt.");

  trakt.fillWatchlist(entries(2));
  await user.click(again);

  expect(await spin(2)).toBeVisible();
});

test("trying again on an empty watchlist without a connection says so", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([]);
  const { user } = launch("/");
  const again = await tryAgain();

  trakt.fail("offline");
  await user.click(again);

  expect(await screen.findByText("Can’t load your watchlist")).toBeVisible();
});

test("every launch reloads the watchlist", async () => {
  const trakt = await signIn();
  const { close } = launch("/");
  await spin(1);
  close();
  trakt.fillWatchlist(entries(2));

  launch("/");

  expect(await spin(2)).toBeVisible();
});

test("coming back after more than 5 minutes reloads the watchlist, with the known number on screen", async () => {
  const trakt = await signIn();
  launch("/");
  await spin(1);
  const reads = trakt.watchlistReads();
  trakt.fillWatchlist(entries(2));

  comeBackAfter(4 * MINUTE);
  await settle();
  expect(trakt.watchlistReads()).toBe(reads);

  const release = trakt.holdWatchlist();
  comeBackAfter(2 * MINUTE);
  await vi.waitFor(() => expect(trakt.watchlistReads()).toBe(reads + 1));
  expect(await spin(1)).toBeVisible();

  release();
  expect(await spin(2)).toBeVisible();
});

test("a reload that fails keeps the known number", async () => {
  const trakt = await signIn();
  launch("/");
  await spin(1);
  trakt.fail("offline");

  comeBackAfter(6 * MINUTE);
  await vi.waitFor(() => expect(trakt.failures()).toBe(1));
  await settle();

  expect(await spin(1)).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("the number stays while the owner is in Settings, however long", async () => {
  const trakt = await signIn();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { user } = launch("/");
  await spin(1);
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await screen.findByRole("heading", { name: "Settings" });

  act(() => vi.advanceTimersByTime(6 * MINUTE));
  const release = trakt.holdWatchlist();
  await user.click(screen.getByRole("button", { name: "Back to start" }));

  expect(await spin(1)).toBeVisible();
  release();
});

test("a session Trakt refuses between two pages leads to Connect", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(entries(300));
  const release = trakt.holdWatchlist();
  launch("/");
  await screen.findByRole("button", { name: "Loading" });
  trakt.endSessionAfterPage();

  release();

  expect(await connectButton()).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Connect your Trakt account");
});
