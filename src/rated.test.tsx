import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { card, openCard, pass, SECOND } from "./test/card";
import { launch } from "./test/launch";
import { entry, type FakeTrakt } from "./test/trakt";

const button = (name: string) => screen.getByRole("button", { name });

const pick = async (user: UserEvent, from: string, score: number) => {
  await user.click(button(from));
  await user.click(button(String(score)));
};

test("a score for a new movie asks when it was watched, then sends the play, the rating and the removal in this order", async () => {
  const { trakt, user } = await openCard();
  await user.click(button("Rate"));
  expect(screen.getByRole("dialog", { name: "Your rating" })).toBeVisible();
  await user.click(button("8"));
  expect(screen.getByRole("dialog", { name: "When watched?" })).toBeVisible();
  await user.click(button("Earlier"));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Rated 8/10, watchedSends to Trakt in 5 s");
  expect(button("8/10")).toHaveAccessibleDescription("Not on Trakt yet");
  expect(button("Watched")).toHaveAccessibleDescription("Not on Trakt yet");
  await pass(4 * SECOND);
  expect(trakt.writes()).toEqual([]);

  await pass(7 * SECOND);
  await vi.waitFor(() =>
    expect(trakt.writes()).toEqual([
      { path: "history", body: { movies: [{ ids: { trakt: 1 }, watched_at: "2020-05-01T12:00:00.000Z" }] } },
      { path: "ratings", body: { movies: [{ ids: { trakt: 1 }, rating: 8 }] } },
      { path: "watchlist/remove", body: { movies: [{ ids: { trakt: 1 } }] } },
    ]),
  );
  await vi.waitFor(() => expect(button("8/10")).not.toHaveAccessibleDescription());
  expect(button("8/10")).toHaveAttribute("aria-pressed", "true");
  expect(button("Watched")).not.toHaveAccessibleDescription();
});

const sent = (name: string) =>
  vi.waitFor(() => {
    expect(button(name)).toHaveAttribute("aria-pressed", "true");
    expect(button(name)).not.toHaveAccessibleDescription();
  });

const openRated = async (score: number) => {
  const app = await openCard();
  await pick(app.user, "Rate", score);
  await app.user.click(button("Now"));
  await pass(10 * SECOND);
  await sent(`${score}/10`);
  return app;
};

test("a new score for a sent movie goes out alone after 5 seconds, without asking for the date", async () => {
  const { trakt, user } = await openRated(8);
  await user.click(button("8/10"));
  expect(button("8")).toHaveAttribute("aria-pressed", "true");
  expect(button("9")).toHaveAttribute("aria-pressed", "false");
  await user.click(button("9"));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Score is now 9/10Sends to Trakt in 5 s");
  expect(button("9/10")).toHaveAccessibleDescription("Not on Trakt yet");
  expect(button("Watched")).not.toHaveAccessibleDescription();
  await pass(4 * SECOND);
  expect(trakt.writes()).toHaveLength(3);

  await pass(6 * SECOND);
  await sent("9/10");
  expect(trakt.writes().slice(3)).toEqual([
    { path: "ratings", body: { movies: [{ ids: { trakt: 1 }, rating: 9 }] } },
  ]);
});

const undo = (user: UserEvent) => user.click(button("Undo"));

test("Undo of a changed score returns the previous one", async () => {
  const { trakt, user } = await openRated(8);
  await pick(user, "8/10", 9);
  await undo(user);

  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  await sent("8/10");
  await sent("Watched");
  await pass(10 * SECOND);
  expect(trakt.writes()).toHaveLength(3);
});

const expectUntouched = () => {
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  for (const name of ["Rate", "Watched"]) {
    expect(button(name)).toHaveAttribute("aria-pressed", "false");
    expect(button(name)).not.toHaveAccessibleDescription();
  }
};

test("Undo of a rated new movie takes back the score and the watch", async () => {
  const { trakt, user } = await openCard();
  await pick(user, "Rate", 8);
  await user.click(button("Now"));
  await undo(user);

  expectUntouched();
  await pass(10 * SECOND);
  expect(trakt.writes()).toEqual([]);
});

test.each([
  ["another score", async (user: UserEvent) => {
    await pick(user, "Rate", 8);
    await user.click(button("Now"));
    await pass(3 * SECOND);
    await pick(user, "8/10", 9);
  }],
  ["a score after Watched", async (user: UserEvent) => {
    await user.click(button("Watched"));
    await user.click(button("Now"));
    await pass(3 * SECOND);
    await pick(user, "Rate", 9);
  }],
])("%s within the 5 seconds starts them again, and all goes out as one choice", async (_, choose) => {
  const { trakt, user } = await openCard();
  await choose(user);

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Rated 9/10, watchedSends to Trakt in 5 s");
  await pass(4 * SECOND);
  expect(trakt.writes()).toEqual([]);

  await pass(8 * SECOND);
  await sent("9/10");
  await sent("Watched");
  expect(trakt.writes().map(({ path }) => path)).toEqual(["history", "ratings", "watchlist/remove"]);
  expect(trakt.writes()[1]?.body).toEqual({ movies: [{ ids: { trakt: 1 }, rating: 9 }] });
});

test("Undo after a second choice returns to the state before the first one", async () => {
  const { trakt, user } = await openCard();
  await user.click(button("Watched"));
  await user.click(button("Now"));
  await pick(user, "Rate", 8);
  await pick(user, "8/10", 9);
  await undo(user);

  expectUntouched();
  await pass(10 * SECOND);
  expect(trakt.writes()).toEqual([]);
});

test("Undo after two changes of a sent score returns the sent one", async () => {
  const { trakt, user } = await openRated(8);
  await pick(user, "8/10", 9);
  await pick(user, "9/10", 10);
  await undo(user);

  await sent("8/10");
  await pass(10 * SECOND);
  expect(trakt.writes()).toHaveLength(3);
});

test.each([
  ["the score", async () => {}],
  ["the date", (user: UserEvent) => user.click(button("8"))],
])("Cancel at %s saves nothing", async (_, proceed) => {
  const { trakt, user } = await openCard();
  await user.click(button("Rate"));
  await proceed(user);
  await user.click(button("Cancel"));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expectUntouched();
  await pass(10 * SECOND);
  expect(trakt.writes()).toEqual([]);
});

test("the score is still on the card after a restart, and Spin again starts without one", async () => {
  const { user, close } = await openCard([entry(1), entry(2)]);
  await pick(user, "Rate", 8);
  await user.click(button("Now"));
  await pass(10 * SECOND);
  await sent("8/10");

  close();
  const restarted = launch("/");
  await restarted.user.click(await screen.findByRole("button", { name: /^Last pick/ }));
  await card();
  await sent("8/10");

  await restarted.user.click(button("Spin again"));
  expect(button("Rate")).toHaveAttribute("aria-pressed", "false");
});

test("the only movie of the watchlist can still be rated from Start after it is sent as watched", async () => {
  const { trakt, user } = await openCard();
  await user.click(button("Watched"));
  await user.click(button("Now"));
  await pass(8 * SECOND);
  await sent("Watched");
  await user.click(button("Back to start"));
  expect(await screen.findByText("Your watchlist is empty")).toBeVisible();

  await user.click(button("Last pick Movie 1"));
  await card();
  await pick(user, "Rate", 7);
  expect(screen.getByRole("status")).toHaveTextContent("Score is now 7/10");
  await pass(8 * SECOND);

  await sent("7/10");
  expect(trakt.writes().map(({ path }) => path)).toEqual(["history", "watchlist/remove", "ratings"]);
});

test.each([
  ["the rating fails", (trakt: FakeTrakt) => trakt.breakWrite("ratings")],
  ["Trakt does not know the movie", (trakt: FakeTrakt) => trakt.forgetMovie(1)],
])("when %s the changed score is not shown as sent", async (_, breakTrakt) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { trakt, user } = await openRated(8);
  breakTrakt(trakt);
  await pick(user, "8/10", 9);
  await pass(10 * SECOND);

  expect(button("9/10")).toHaveAccessibleDescription("Not on Trakt yet");
});
