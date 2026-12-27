import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { CLIENT_ID, field, submit } from "./test/owner";
import { connectButton, signIn, signInFromAnotherTab, spinButton } from "./test/sign-in";
import { entry, type FakeTrakt, USERNAME } from "./test/trakt";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const weighting = () => screen.findByRole("switch", { name: "Movies that waited longer come up more often" });

const openSettings = async (user: UserEvent) => {
  await user.click(await screen.findByRole("button", { name: "Settings" }));
  await screen.findByRole("heading", { name: "Settings" });
};
const back = (user: UserEvent) => user.click(button("Back to start"));

const twoDates = [
  { ...entry(1), listed_at: "2020-01-01T00:00:00.000Z" },
  { ...entry(2), listed_at: "2026-01-01T00:00:00.000Z" },
];

test("movies that waited longer come up more often by default", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(twoDates);
  vi.spyOn(Math, "random").mockReturnValue(0.6);
  const { user } = launch("/");
  await openSettings(user);
  expect(await weighting()).toBeChecked();

  await back(user);
  await user.click(await spinButton());

  expect(await screen.findByRole("heading", { name: "Movie 1" })).toBeVisible();
});

test("with the switch off all chances are equal, also after a restart", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist(twoDates);
  vi.spyOn(Math, "random").mockReturnValue(0.6);
  const { user, close } = launch("/");
  await openSettings(user);
  await user.click(await weighting());
  expect(await weighting()).not.toBeChecked();

  close();
  const restarted = launch("/");
  await openSettings(restarted.user);
  expect(await weighting()).not.toBeChecked();
  await back(restarted.user);
  await restarted.user.click(await spinButton());

  expect(await screen.findByRole("heading", { name: "Movie 2" })).toBeVisible();
});

const DISCLAIMER = "Traktoulette uses Trakt but is not endorsed or certified by Trakt.";

test("Settings show Trakt's disclaimer, signed in or not", async () => {
  await signIn();
  const { user, close } = launch("/");
  await openSettings(user);
  expect(screen.getByText(DISCLAIMER)).toBeVisible();

  close();
  localStorage.clear();
  const stranger = launch("/");
  await submit(stranger.user, CLIENT_ID);
  await openSettings(stranger.user);
  expect(screen.getByText(DISCLAIMER)).toBeVisible();
});

test("Settings show the connected Trakt account", async () => {
  await signIn();
  const { user } = launch("/");
  await openSettings(user);

  expect(await screen.findByText(USERNAME)).toBeVisible();
  expect(screen.getByText("Trakt account")).toBeVisible();
  expect(button("Sign out")).not.toHaveAttribute("aria-pressed");
});

test("without a sign-in there is no account section", async () => {
  const { user } = launch("/");
  await submit(user, CLIENT_ID);
  await openSettings(user);

  expect(screen.queryByText("Trakt account")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  expect(button(/^Client ID/)).toBeVisible();
});

test.each([
  ["the account cannot be loaded", (trakt: FakeTrakt) => trakt.failAccount()],
  ["there is no connection", (trakt: FakeTrakt) => trakt.fail("offline")],
])("when %s the rest of Settings still works", async (_, breakDown) => {
  const trakt = await signIn();
  breakDown(trakt);
  const { user } = launch("/");
  await openSettings(user);
  await vi.waitFor(() => expect(trakt.failures()).toBeGreaterThan(0));

  await user.click(await weighting());
  expect(await weighting()).not.toBeChecked();
  expect(screen.queryByText(USERNAME)).not.toBeInTheDocument();
  await user.click(button("Sign out"));

  expect(await connectButton()).toBeVisible();
});

const lastPick = () => screen.queryByRole("button", { name: /^Last pick/ });

const spinOnce = async (user: UserEvent) => {
  await user.click(await spinButton());
  await screen.findByRole("heading", { name: /^Movie/ });
  await back(user);
  await spinButton();
};

const chooseDrama = async (user: UserEvent) => {
  await user.click(await screen.findByRole("button", { name: "Genres: any genre" }));
  await user.click(button("Drama"));
  await user.click(button("Done"));
};

const reconnect = async (trakt: FakeTrakt, { user, left, close }: ReturnType<typeof launch>) => {
  await user.click(await connectButton());
  const answer = trakt.approve(await left());
  close();
  return launch(answer);
};

test("Sign out forgets the last pick and the round, and keeps the client ID, filters and the switch", async () => {
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2)]);
  vi.spyOn(Math, "random").mockReturnValue(0);
  const app = launch("/");
  await chooseDrama(app.user);
  await spinOnce(app.user);
  expect(lastPick()).toHaveAccessibleName("Last pick Movie 1");
  await openSettings(app.user);
  await app.user.click(await weighting());

  await app.user.click(button("Sign out"));

  expect(await connectButton()).toBeVisible();
  expect(screen.getByText("Connect your Trakt account")).toBeVisible();
  expect(lastPick()).not.toBeInTheDocument();
  expect(button("Genres: Drama")).toBeVisible();
  await openSettings(app.user);
  expect(await weighting()).not.toBeChecked();
  expect(button(`Client ID ${CLIENT_ID}`)).toBeVisible();
  await back(app.user);

  const { user } = await reconnect(trakt, app);
  await spinButton();
  expect(lastPick()).not.toBeInTheDocument();
  await spinOnce(user);
  expect(lastPick()).toHaveAccessibleName("Last pick Movie 1");
});

test("the owner stays signed out after a restart", async () => {
  await signIn();
  const { user, close } = launch("/");
  await openSettings(user);
  await user.click(button("Sign out"));
  await connectButton();

  close();
  launch("/");

  expect(await connectButton()).toBeVisible();
});

test("after Sign out nothing of the old watchlist or account is shown to the next sign-in", async () => {
  const trakt = await signIn();
  const app = launch("/");
  await openSettings(app.user);
  await screen.findByText(USERNAME);
  await app.user.click(button("Sign out"));
  await app.user.click(await connectButton());

  const answer = trakt.approve(await app.left());
  trakt.fillWatchlist([entry(7), entry(8)]);
  trakt.renameAccount("someone-else");
  const tab = launch(answer);
  await screen.findByRole("button", { name: "Spin (2)" });
  tab.close();
  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));

  expect(await screen.findByRole("button", { name: "Spin (2)" })).toBeVisible();
  await openSettings(app.user);
  expect(await screen.findByText("someone-else")).toBeVisible();
});

test("after Sign out the next sign-in asks for IMDb ratings again", async () => {
  const trakt = await signIn();
  const app = launch("/");
  await app.user.click(await spinButton());
  await screen.findByText("IMDb 7.0");
  await back(app.user);
  await openSettings(app.user);
  await app.user.click(button("Sign out"));
  trakt.rateOnImdb({ rating: 6.5, votes: 10, link: null });
  await signInFromAnotherTab(trakt, app);
  await app.user.click(await spinButton());

  expect(await screen.findByText("IMDb 6.5")).toBeVisible();
  expect(trakt.ratingsReads()).toEqual([1, 1]);
});

test("Sign out removes the posters kept on the phone", async () => {
  await signIn();
  const remove = vi.spyOn(caches, "delete");
  const { user } = launch("/");
  await openSettings(user);
  expect(remove).not.toHaveBeenCalled();

  await user.click(button("Sign out"));

  expect(remove).toHaveBeenCalledWith("posters");
});

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const watch = async (user: UserEvent) => {
  await user.click(button("Watched"));
  await user.click(button("Now"));
};

test("after Sign out a movie watched before is back in the pool of the next sign-in", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const trakt = await signIn();
  const app = launch("/");
  await app.user.click(await spinButton());
  await screen.findByRole("heading", { name: "Movie 1" });
  await watch(app.user);
  await back(app.user);
  expect(await screen.findByText("Your watchlist is empty", undefined, { timeout: 5000 })).toBeVisible();
  await openSettings(app.user);
  await app.user.click(button("Sign out"));

  trakt.fillWatchlist([entry(1)]);
  await signInFromAnotherTab(trakt, app);

  expect(await screen.findByRole("button", { name: "Spin (1)" })).toBeVisible();
});

test("a watch still waiting to be sent at Sign out never reaches the next sign-in", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const trakt = await signIn();
  trakt.fillWatchlist([entry(1), entry(2)]);
  const release = trakt.holdWrites();
  const app = launch("/");
  await app.user.click(await spinButton());
  await screen.findByRole("heading", { name: /^Movie/ });
  await watch(app.user);
  await app.user.click(button("Spin again"));
  await watch(app.user);
  await back(app.user);
  await openSettings(app.user);
  await app.user.click(button("Sign out"));
  await app.user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sign out" }));
  await signInFromAnotherTab(trakt, app);

  release();
  await pass(10_000);

  expect(trakt.writes().map(({ path }) => path)).toEqual(["history"]);
  expect(await screen.findByRole("button", { name: "Spin (2)" })).toBeVisible();
});

const NEW_CLIENT_ID = CLIENT_ID.toUpperCase();
const WARNING = "Saving a new ID signs you out. Ratings not sent yet will be lost.";

const openSetup = async (user: UserEvent) => {
  await openSettings(user);
  await user.click(button(/^Client ID/));
  return field();
};

test("the client ID row opens Setup with the current ID and a way back", async () => {
  await signIn();
  const { user } = launch("/");

  expect(await openSetup(user)).toHaveValue(CLIENT_ID);
  expect(button("Save")).toBeDisabled();
  await back(user);

  expect(await screen.findByRole("heading", { name: "Settings" })).toBeVisible();
});

test("a changed client ID warns about signing out until it is changed back", async () => {
  await signIn();
  const { user } = launch("/");
  const input = await openSetup(user);

  await user.type(input, "0");
  expect(input).toHaveAccessibleDescription(WARNING);
  expect(input).toBeValid();
  expect(button("Save and sign out")).toBeEnabled();

  await user.type(input, "{Backspace}");
  expect(input).not.toHaveAccessibleDescription(WARNING);
  expect(button("Save")).toBeDisabled();
});

test("without a sign-in a changed client ID is saved without a warning", async () => {
  const { user } = launch("/");
  await submit(user, CLIENT_ID);
  const input = await openSetup(user);

  await user.type(input, "0");

  expect(input).not.toHaveAccessibleDescription(WARNING);
  expect(button("Save")).toBeEnabled();
});

test("Save and sign out keeps the new client ID and forgets what Sign out forgets", async () => {
  const trakt = await signIn();
  const app = launch("/");
  await chooseDrama(app.user);
  await spinOnce(app.user);
  await openSetup(app.user);
  const remove = vi.spyOn(caches, "delete");
  await submit(app.user, NEW_CLIENT_ID);

  expect(await connectButton()).toBeVisible();
  expect(remove).toHaveBeenCalledWith("posters");
  expect(button("Genres: Drama")).toBeVisible();
  await app.user.click(await connectButton());
  const url = await app.left();
  expect(url.searchParams.get("client_id")).toBe(NEW_CLIENT_ID);
  const answer = trakt.approve(url);
  app.close();
  launch(answer);

  await spinButton();
  expect(lastPick()).not.toBeInTheDocument();
});
