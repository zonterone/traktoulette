import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { launch } from "./test/launch";
import { signIn, spinButton } from "./test/sign-in";
import { entry } from "./test/trakt";

const card = () => screen.findByRole("heading", { level: 1, name: /^Movie/ });
const poster = () => screen.getByRole("img", { name: "Movie poster" });
const imdb = () => screen.queryByText(/^IMDb/);

const reopen = async (user: UserEvent) => {
  await user.click(screen.getByRole("button", { name: "Back to start" }));
  await user.click(await screen.findByRole("button", { name: /^Last pick/ }));
  await card();
};

test("a full movie shows both ratings, the trailer and the poster", async () => {
  await signIn();
  const { user } = launch("/");

  await user.click(await spinButton());

  expect(await screen.findByText("IMDb 7.0")).toBeVisible();
  expect(screen.getByText("Trakt 72%")).toBeVisible();
  expect(screen.getByRole("link", { name: "Watch trailer" })).toHaveAttribute(
    "href",
    "https://youtube.com/watch?v=1",
  );
  expect(screen.getByText("Loading poster")).toBeVisible();

  fireEvent.load(poster());

  expect(screen.queryByText("Loading poster")).not.toBeInTheDocument();
  expect(poster()).toBeVisible();
});

test("a poster that fails to load reads No poster, and the next movie loads its own", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2)]);
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();

  fireEvent.error(poster());

  expect(screen.getByText("No poster")).toBeVisible();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Spin again" }));

  expect(screen.getByText("Loading poster")).toBeVisible();
  expect(screen.queryByText("No poster")).not.toBeInTheDocument();
});

test("the card is ready before the IMDb rating arrives", async () => {
  const trakt = await signIn();
  const release = trakt.holdRatings();
  const { user } = launch("/");

  await user.click(await spinButton());

  expect(await card()).toHaveTextContent("Movie 1");
  expect(screen.getByText("Trakt 72%")).toBeVisible();
  expect(imdb()).not.toBeInTheDocument();

  release();

  expect(await screen.findByText("IMDb 7.0")).toBeVisible();
});

test("a failed ratings request only leaves the IMDb rating out", async () => {
  const trakt = await signIn();
  trakt.failRatings();
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();
  const complete = screen.getByRole("main").textContent;

  await waitFor(() => expect(trakt.ratingsReads()).toEqual([1]));
  await reopen(user);

  await waitFor(() => expect(trakt.ratingsReads()).toEqual([1, 1]));
  expect(screen.getByRole("main").textContent).toBe(complete);
  expect(imdb()).not.toBeInTheDocument();
});

test.each([
  ["a rating", { rating: 7.44, votes: 10, link: null }, "Trakt 72%IMDb 7.4A letter"],
  ["no votes", { rating: 7.44, votes: 0, link: null }, "Trakt 72%A letter"],
  ["no IMDb entry", null, "Trakt 72%A letter"],
])("with %s, opening the same movie again does not ask for its ratings again", async (_, rating, text) => {
  const trakt = await signIn();
  trakt.rateOnImdb(rating);
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();
  await waitFor(() => expect(trakt.ratingsReads()).toEqual([1]));

  await reopen(user);

  await waitFor(() => expect(screen.getByRole("main")).toHaveTextContent(text));
  expect(trakt.ratingsReads()).toEqual([1]);
});

test("each movie gets its own IMDb rating with one request", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2)]);
  const { user } = launch("/");
  await user.click(await spinButton());
  await card();
  await screen.findByText("IMDb 7.0");
  trakt.rateOnImdb({ rating: 6.5, votes: 10, link: null });
  const release = trakt.holdRatings();

  await user.click(screen.getByRole("button", { name: "Spin again" }));

  expect(imdb()).not.toBeInTheDocument();
  release();
  expect(await screen.findByText("IMDb 6.5")).toBeVisible();
  expect(trakt.ratingsReads().toSorted()).toEqual([1, 2]);
});
