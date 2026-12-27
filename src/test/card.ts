import { act, screen } from "@testing-library/react";
import { vi } from "vitest";
import { launch } from "./launch";
import { signIn, spinButton } from "./sign-in";
import { entry } from "./trakt";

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
