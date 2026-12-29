import { screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { button } from "./test/card";
import { launch } from "./test/launch";
import { CLIENT_ID } from "./test/owner";
import { connectButton, signIn } from "./test/sign-in";
import { entry } from "./test/trakt";

const spin = (size: number) => screen.findByRole("button", { name: `Spin (${size})` });
const done = (size: number) => screen.findByRole("button", { name: `Done (${size})` });
const options = (title: string) =>
  within(screen.getByRole("group", { name: title }))
    .getAllByRole("button")
    .map(({ textContent }) => textContent);

const releasedIn = (...years: (number | null)[]) => years.map((year, index) => entry(index + 1, { year }));

test("choosing genres narrows the pool at once and names them in the phrase", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([
    entry(1, { genres: ["drama"] }),
    entry(2, { genres: ["science-fiction", "drama"] }),
    entry(3, { genres: ["comedy"] }),
    entry(4, { genres: [] }),
  ]);
  const { user } = launch("/");
  await spin(4);

  await user.click(button("Genres: any genre"));
  expect(screen.getByRole("heading", { name: "Genres, choose several" })).toBeVisible();

  await user.click(button("Science Fiction"));
  expect(button("Science Fiction")).toBePressed();
  expect(button("Genres: Science Fiction")).toBeVisible();
  expect(await done(1)).toBeVisible();

  await user.click(button("Comedy"));
  expect(button("Genres: Science Fiction or Comedy")).toBeVisible();
  expect(await done(2)).toBeVisible();

  await user.click(button("Drama"));
  expect(button("Genres: Science Fiction +2")).toBeVisible();
  expect(await done(3)).toBeVisible();

  await user.click(button("Science Fiction"));
  expect(button("Genres: Comedy or Drama")).toBeVisible();
  expect(await done(3)).toBeVisible();
});

test("the options cover Spin until Done", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1, { genres: ["drama"] }), entry(2, { genres: ["comedy"] })]);
  const { user } = launch("/");
  await spin(2);

  await user.click(button("Genres: any genre"));
  expect(screen.queryByRole("button", { name: /^Spin/ })).not.toBeInTheDocument();

  await user.click(button("Drama"));
  await user.click(button("Done (1)"));
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
  expect(await spin(1)).toBeEnabled();
});

test("a tap outside the options closes them, and a tap on another word opens its options", async () => {
  await signIn();
  const { user } = launch("/");
  await spin(1);

  await user.click(button("Genres: any genre"));
  await user.click(screen.getByRole("heading", { name: "Genres, choose several" }));
  await user.click(screen.getByRole("group", { name: "Genres, choose several" }));
  expect(screen.getByRole("group", { name: "Genres, choose several" })).toBeVisible();

  await user.click(screen.getByText("Tonight"));
  expect(screen.queryByRole("group")).not.toBeInTheDocument();

  await user.click(button("Genres: any genre"));
  await user.click(screen.getByRole("heading", { name: "Traktoulette" }));
  expect(screen.queryByRole("group")).not.toBeInTheDocument();

  await user.click(button("Genres: any genre"));
  await user.click(button("From year: any year"));
  expect(screen.getByRole("group", { name: "From year" })).toBeVisible();
});

test("the lists of years go up to the current decade and the current year", async () => {
  await signIn();
  vi.setSystemTime(new Date(2031, 0, 1, 12));
  const { user } = launch("/");
  await spin(1);

  await user.click(button("From year: any year"));
  expect(options("From year")).toEqual(["Any", "1960", "1970", "1980", "1990", "2000", "2010", "2020", "2030"]);
  expect(button("Any")).toBePressed();

  await user.click(button("To year: 2031"));
  expect(options("To year")).toEqual(["1969", "1979", "1989", "1999", "2009", "2019", "2029", "2031"]);
  expect(button("2031")).toBePressed();
});

test("the years narrow the pool, and any year brings everything back", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(releasedIn(1948, 1985, 1990, 1999, 2000, null));
  const { user } = launch("/");
  await spin(6);

  await user.click(button("From year: any year"));
  await user.click(button("1990"));
  expect(button("From year: 1990")).toBeVisible();
  expect(await done(3)).toBeVisible();

  await user.click(button(`To year: ${new Date().getFullYear()}`));
  await user.click(button("1999"));
  expect(button("To year: 1999")).toBeVisible();
  expect(await done(2)).toBeVisible();

  await user.click(button("From year: 1990"));
  await user.click(button("Any"));
  expect(await done(4)).toBeVisible();
});

test("choosing one year moves the other out of the way", async () => {
  await signIn();
  vi.setSystemTime(new Date(2026, 11, 27, 12));
  const { user } = launch("/");
  await spin(1);

  await user.click(button("From year: any year"));
  await user.click(button("2010"));
  await user.click(button("To year: 2026"));
  await user.click(button("1989"));
  expect(button("From year: 1980")).toBeVisible();

  await user.click(button("From year: 1980"));
  await user.click(button("2000"));
  expect(button("To year: 2000")).toBeVisible();

  await user.click(button("1970"));
  expect(button("To year: 2000")).toBeVisible();

  await user.click(button("2020"));
  await user.click(button("To year: 2020"));
  await user.click(button("2026"));
  expect(button("From year: 2020")).toBeVisible();
});

test("the current year as the upper bound means no limit, also next year", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(releasedIn(2019, 2026, 2027));
  vi.setSystemTime(new Date(2026, 11, 27, 12));
  const { user, close } = launch("/");
  await spin(3);
  await user.click(button("To year: 2026"));
  await user.click(button("2019"));
  expect(await done(1)).toBeVisible();
  await user.click(button("2026"));
  expect(await done(3)).toBeVisible();
  close();

  vi.setSystemTime(new Date(2027, 0, 1, 12));
  launch("/");

  expect(await spin(3)).toBeVisible();
  expect(button("To year: 2027")).toBeVisible();
});

test("a maximum duration narrows the pool", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([
    entry(1, { runtime: 120 }),
    entry(2, { runtime: 130 }),
    entry(3, { runtime: 300 }),
    entry(4, { runtime: null }),
  ]);
  const { user } = launch("/");
  await spin(4);
  expect(screen.getByText("of")).toBeVisible();

  await user.click(button("Maximum duration: any length"));
  expect(options("Maximum duration")).toEqual(["1h 30m", "1h 40m", "1h 50m", "2h", "2h 10m", "2h 30m", "3h", "Any"]);

  await user.click(button("2h 10m"));
  expect(button("Maximum duration: 2h 10m")).toBeVisible();
  expect(screen.getByText("up to")).toBeVisible();
  expect(await done(2)).toBeVisible();

  await user.click(button("Any"));
  expect(await done(4)).toBeVisible();
});

test("a minimum Trakt rating narrows the pool", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([
    entry(1, { rating: 6.9 }),
    entry(2, { rating: 7 }),
    entry(3, { rating: 9.1 }),
    entry(4, { rating: 0, votes: 0 }),
  ]);
  const { user } = launch("/");
  await spin(4);

  await user.click(button("Minimum Trakt rating: anything"));
  expect(options("Minimum Trakt rating")).toEqual(["Any", "50%", "60%", "65%", "70%", "75%", "80%", "85%"]);

  await user.click(button("70%"));
  expect(button("Minimum Trakt rating: 70%+")).toBeVisible();
  expect(await done(2)).toBeVisible();

  await user.click(button("Any"));
  expect(await done(4)).toBeVisible();
});

test("when nothing matches Spin is off, and Reset clears every filter", async () => {
  const trakt = await signIn();
  vi.setSystemTime(new Date(2026, 11, 27, 12));
  trakt.fillWatchlist([entry(1, { genres: ["drama"], year: 1985, runtime: 200, rating: 6 }), entry(2)]);
  const { user } = launch("/");
  await spin(2);
  const choose = async (word: string, option: string) => {
    await user.click(button(word));
    await user.click(button(option));
  };
  await choose("Genres: any genre", "Science Fiction");
  await choose("From year: any year", "1980");
  await choose("To year: 2026", "1989");
  await choose("Maximum duration: any length", "1h 30m");
  await choose("Minimum Trakt rating: anything", "85%");

  expect(await done(0)).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  await user.click(button("Done (0)"));
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
  expect(await spin(0)).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("No movies matchTap a word above to loosen it.");

  await user.click(button("Reset"));
  expect(await spin(2)).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(button("Genres: any genre")).toBeVisible();
  expect(button("From year: any year")).toBeVisible();
  expect(button("To year: 2026")).toBeVisible();
  expect(button("Maximum duration: any length")).toBeVisible();
  expect(button("Minimum Trakt rating: anything")).toBeVisible();
});

test("the filters survive a restart and the end of Trakt access", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2, { genres: ["comedy"], rating: 8 }), entry(3, { genres: ["comedy"] })]);
  const first = launch("/");
  await spin(3);
  await first.user.click(button("Genres: any genre"));
  await first.user.click(button("Comedy"));
  await first.user.click(button("Minimum Trakt rating: anything"));
  await first.user.click(button("80%"));
  await done(1);
  first.close();

  const second = launch("/");
  expect(await spin(1)).toBeVisible();
  expect(button("Genres: Comedy")).toBeVisible();
  expect(button("Minimum Trakt rating: 80%+")).toBeVisible();
  second.close();

  trakt.endSession();
  launch("/");
  expect(await connectButton()).toBeVisible();
  expect(button("Genres: Comedy")).toBeVisible();
});

test("a chosen genre that left the watchlist stays in the options until it is unchosen", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1, { genres: ["western"] }), entry(2, { genres: ["drama"] })]);
  const first = launch("/");
  await spin(2);
  await first.user.click(button("Genres: any genre"));
  await first.user.click(button("Western"));
  first.close();
  trakt.fillWatchlist([entry(2, { genres: ["drama"] }), entry(3, { genres: ["comedy"], released: "2999-01-01" })]);

  const { user } = launch("/");
  expect(await spin(0)).toBeDisabled();
  await user.click(button("Genres: Western"));
  expect(options("Genres, choose several")).toEqual(["Drama", "Western"]);

  await user.click(button("Western"));
  expect(options("Genres, choose several")).toEqual(["Drama"]);
  expect(await done(1)).toBeVisible();
});

test("the options cover the messages, and Done has no number before the watchlist loads", async () => {
  const trakt = await signIn();
  trakt.fail("offline");
  const { user } = launch("/");
  expect(await screen.findByRole("status")).toHaveTextContent("Can’t load your watchlist");
  const failures = trakt.failures();

  await user.click(button("Genres: any genre"));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  expect(button("Done")).toBeVisible();

  await user.click(button("Genres: any genre"));
  expect(screen.getByRole("status")).toBeVisible();
  expect(trakt.failures()).toBe(failures);
});

test("an instance set up before there were filters starts without any", async () => {
  localStorage.setItem("traktoulette", JSON.stringify({ state: { clientId: CLIENT_ID }, version: 0 }));

  launch("/");

  expect(await connectButton()).toBeVisible();
  expect(button("Genres: any genre")).toBeVisible();
});

test("a lower bound of the current year leaves no upper limit behind", async () => {
  await signIn();
  vi.setSystemTime(new Date(2030, 5, 1, 12));
  const { user, close } = launch("/");
  await spin(1);
  await user.click(button("To year: 2030"));
  await user.click(button("2019"));
  await user.click(button("From year: any year"));
  await user.click(button("2030"));
  expect(button("To year: 2030")).toBeVisible();
  close();

  vi.setSystemTime(new Date(2031, 5, 1, 12));
  launch("/");

  expect(await screen.findByRole("button", { name: "To year: 2031" })).toBeVisible();
});
