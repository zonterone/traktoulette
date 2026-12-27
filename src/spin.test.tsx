import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { connectButton, signIn, spinButton } from "./test/sign-in";
import { entry } from "./test/trakt";

const card = () => screen.findByRole("heading", { level: 1, name: /^Movie/ });

test("Spin opens the card of a movie from the watchlist with its details", async () => {
  await signIn();
  const { user } = launch("/");

  await user.click(await spinButton());

  expect(await card()).toHaveTextContent("Movie 1");
  expect(screen.getByRole("img", { name: "Movie poster" })).toHaveAttribute(
    "src",
    "https://media.trakt.tv/movies/1/medium/poster.webp",
  );
  expect(screen.getByRole("img", { name: "Movie poster" })).toHaveAttribute("crossorigin", "anonymous");
  expect(screen.getByText("2020, 1h 44m, Drama, Science Fiction")).toBeVisible();
  expect(screen.getByText("Trakt 72%")).toBeVisible();
  expect(screen.getByText("A letter arrives forty years late.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Open on Trakt" })).toHaveAttribute(
    "href",
    "https://app.trakt.tv/movies/movie-1-2020",
  );
});

test("a detail Trakt does not have is left out of the card", async () => {
  const trakt = await signIn();
  trakt.rateOnImdb({ rating: null, votes: 0, link: null });
  trakt.fillWatchlist([
    entry(1, {
      ids: { trakt: 1 },
      year: null,
      runtime: null,
      genres: [],
      rating: 0,
      votes: 0,
      overview: null,
      trailer: null,
      images: { poster: [] },
    }),
  ]);
  const { user } = launch("/");

  await user.click(await spinButton());

  await card();
  expect(screen.getByRole("main")).toHaveTextContent(/^No posterMovie 1Open on TraktRateSpin againWatched$/);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open on Trakt" })).toHaveAttribute(
    "href",
    "https://app.trakt.tv/movies/1",
  );
});

test.each([
  [45, "45m"],
  [60, "1h"],
  [128, "2h 8m"],
])("a movie of %i minutes reads %s", async (runtime, text) => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1, { runtime, year: null, genres: ["none"] })]);
  const { user } = launch("/");

  await user.click(await spinButton());

  await card();
  expect(screen.getByText(text)).toBeVisible();
});

const again = () => screen.getByRole("button", { name: "Spin again" });
const title = async () => (await card()).textContent;

test("Spin again shows every movie once before any repeats", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2), entry(3)]);
  const { user } = launch("/");
  await user.click(await spinButton());
  const seen = [await title()];

  await user.click(again());
  seen.push(await title());
  await user.click(again());
  seen.push(await title());

  expect(seen.sort()).toEqual(["Movie 1", "Movie 2", "Movie 3"]);
});

test("the round goes on after a restart", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2), entry(3)]);
  const { user, close } = launch("/");
  await user.click(await spinButton());
  const seen = [await title()];
  await user.click(again());
  seen.push(await title());

  close();
  const restarted = launch("/");
  await restarted.user.click(await spinButton());
  seen.push(await title());

  expect(seen.sort()).toEqual(["Movie 1", "Movie 2", "Movie 3"]);
});

const lastPick = () => screen.findByRole("button", { name: /^Last pick/ });

test("Start keeps the last pick and opens it without spinning, also after a restart and off the watchlist", async () => {
  const trakt = await signIn();
  const { user, close } = launch("/");
  await spinButton();
  expect(screen.queryByRole("button", { name: /^Last pick/ })).not.toBeInTheDocument();
  await user.click(await spinButton());
  await card();

  close();
  trakt.fillWatchlist([entry(2), entry(3)]);
  const restarted = launch("/");
  await restarted.user.click(await screen.findByRole("button", { name: "Last pick Movie 1" }));

  expect(await card()).toHaveTextContent("Movie 1");
  expect(screen.getByText("2020, 1h 44m, Drama, Science Fiction")).toBeVisible();
  await restarted.user.click(screen.getByRole("button", { name: "Back to start" }));
  expect(await lastPick()).toHaveTextContent("Movie 1");
  expect(within(await lastPick()).getByRole("presentation")).toHaveAttribute("crossorigin", "anonymous");
});

test("without a connection the last pick is still there, and only spinning again is off", async () => {
  const trakt = await signIn();
  const { user, close } = launch("/");
  await user.click(await spinButton());
  await card();

  close();
  trakt.fail("offline");
  const restarted = launch("/");
  await screen.findByText("Can’t load your watchlist");
  await restarted.user.click(await lastPick());

  expect(await card()).toHaveTextContent("Movie 1");
  expect(again()).toBeDisabled();
});

test("the last pick can be opened while the watchlist loads", async () => {
  const trakt = await signIn();
  const { user, close } = launch("/");
  await user.click(await spinButton());
  await card();

  close();
  const release = trakt.holdWatchlist();
  const restarted = launch("/");
  await screen.findByRole("button", { name: "Loading" });
  await restarted.user.click(await lastPick());
  await card();
  expect(again()).toBeDisabled();

  release();
  await vi.waitFor(() => expect(again()).toBeEnabled());
});

test.each([
  ["the button", (user: UserEvent) => user.click(screen.getByRole("button", { name: "Back to start" }))],
  ["the phone's gesture", () => window.history.back()],
])("however many spins, one step back by %s returns to Start", async (_, back) => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2)]);
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();
  await user.click(again());
  await user.click(again());
  const shown = await title();

  await back(user);

  expect(await lastPick()).toHaveAccessibleName(`Last pick ${shown}`);
});

test("the card's address opens Start until there is a pick", async () => {
  await signIn();

  launch("/movie");

  expect(await spinButton()).toBeVisible();
  expect(window.location.pathname).toBe("/");
});

test("the last pick is hidden while the owner is not connected and comes back with the connection", async () => {
  const trakt = await signIn();
  const { user, close } = launch("/");
  await user.click(await spinButton());
  await card();

  close();
  trakt.endSession();
  const { user: again, left, close: leaveApp } = launch("/");
  await connectButton();
  expect(screen.queryByRole("button", { name: /^Last pick/ })).not.toBeInTheDocument();

  await again.click(await connectButton());
  const answer = trakt.approve(await left());
  leaveApp();
  launch(answer);

  expect(await lastPick()).toHaveTextContent("Movie 1");
});

test("changing filters does not restart the round", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([
    entry(1, { genres: ["drama"] }),
    entry(2, { genres: ["comedy"] }),
    entry(3, { genres: ["horror"] }),
  ]);
  vi.spyOn(Math, "random").mockReturnValue(0);
  const { user } = launch("/");
  const toggle = async (...genres: string[]) => {
    await user.click(await screen.findByRole("button", { name: /^Genres/ }));
    for (const genre of genres) await user.click(screen.getByRole("button", { name: genre }));
    await user.click(screen.getByRole("button", { name: "Done" }));
  };
  const spinOnce = async () => {
    await user.click(await spinButton());
    const shown = await title();
    await user.click(screen.getByRole("button", { name: "Back to start" }));
    await lastPick();
    return shown;
  };

  await toggle("Drama");
  expect(await spinOnce()).toBe("Movie 1");

  await toggle("Drama", "Comedy");
  expect(await spinOnce()).toBe("Movie 2");
  expect(await spinOnce()).toBe("Movie 2");

  await toggle("Comedy");
  expect(await spinOnce()).toBe("Movie 3");
});

test("the last pick makes room for the filter options and stays when nothing matches", async () => {
  await signIn();
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();
  await user.click(screen.getByRole("button", { name: "Back to start" }));
  await lastPick();

  await user.click(screen.getByRole("button", { name: "Minimum Trakt rating: anything" }));
  expect(screen.queryByRole("button", { name: /^Last pick/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "85%" }));
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByText("No movies match")).toBeVisible();
  await user.click(await lastPick());

  expect(await card()).toHaveTextContent("Movie 1");
  expect(again()).toBeDisabled();
});
