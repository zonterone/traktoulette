import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, vi } from "vitest";
import { launch } from "./launch";
import { signIn, spinButton } from "./sign-in";
import { entry, type FakeTrakt } from "./trakt";

export const SECOND = 1000;

export const card = () => screen.findByRole("heading", { level: 1, name: /^Movie/ });
export const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

export const openCard = async (entries = [entry(1)]) => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const trakt = await signIn();
  trakt.fillWatchlist(entries);
  const app = launch("/");
  await app.user.click(await spinButton());
  await card();
  return { trakt, ...app };
};

export const WATCH = ["history", "watchlist/remove"];

export const button = (name: string | RegExp) => screen.getByRole("button", { name });

export const watch = async (user: UserEvent) => {
  await user.click(button("Watched"));
  await user.click(button("Now"));
};

export const sentPaths = (trakt: FakeTrakt) => trakt.writes().map(({ path }) => path);

export const playedAtMs = (trakt: FakeTrakt) => {
  const [play] = trakt.plays();
  if (play === undefined) throw new Error("Trakt has no play");
  return Date.parse(play.watchedAt);
};

export const saved = () => screen.queryByText("Saved on this phone");

export const sent = (...names: string[]) =>
  vi.waitFor(() => {
    for (const name of names) {
      expect(button(name)).toHaveAttribute("aria-pressed", "true");
      expect(button(name)).not.toHaveAccessibleDescription();
    }
  });

export const RATED_WATCH = ["history", "ratings", "watchlist/remove"];

export const rate = async (user: UserEvent, from: string, score: number) => {
  await user.click(button(from));
  await user.click(button(String(score)));
};

export const rateAndWatch = async (user: UserEvent, score: number) => {
  await rate(user, "Rate", score);
  await user.click(button("Now"));
};

export const expectWaiting = (...names: string[]) => {
  for (const name of names) expect(button(name)).toHaveAccessibleDescription("Not on Trakt yet");
};

export const openLastPick = async (user: UserEvent) => {
  await spinButton();
  await user.click(await screen.findByRole("button", { name: /^Last pick/ }));
  await card();
};
