import { act, fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { allowMotion, reduceMotion } from "./test/motion";
import { signIn, spinButton } from "./test/sign-in";
import { entry } from "./test/trakt";

const heading = () => screen.getByRole("heading", { level: 1 });
const title = () => heading().textContent;
const details = () => screen.queryByRole("link", { name: "Open on Trakt" });
const poster = () => screen.queryByRole("img", { name: "Movie poster" });
const button = (name: string | RegExp) => screen.getByRole("button", { name });

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const press = async (target: HTMLElement) => {
  fireEvent.click(target);
  await wait(0);
};

const leave = async (go: () => void) => {
  await act(async () => {
    const left = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    go();
    await left;
  });
  await wait(0);
};

const pressBack = () => fireEvent.click(button("Back to start"));

const CUTS_MS = [170, 170, 170, 170, 200, 240, 300, 380, 480];
const HOLD_MS = 650;
const SPIN_MS = 2930;

const open = async (entries: unknown[]) => {
  const trakt = await signIn();
  trakt.fillWatchlist(entries);
  allowMotion();
  launch("/");
  await spinButton();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  return trakt;
};

const spin = () => press(button(/^Spin/));

const titlesUntilLanding = async () => {
  const titles = [title()];
  for (const ms of CUTS_MS) {
    await wait(ms);
    titles.push(title());
  }
  return titles;
};

test("titles change with hard cuts, slow down and stop on the picked movie, then its details appear", async () => {
  await open([entry(1), entry(2), entry(3)]);
  await spin();

  for (const ms of CUTS_MS) {
    const shown = title();
    await wait(ms - 1);
    expect(title()).toBe(shown);
    await wait(1);
    expect(title()).not.toBe(shown);
  }
  const picked = title();

  await wait(HOLD_MS - 1);
  expect(title()).toBe(picked);
  expect(details()).not.toBeInTheDocument();
  expect(poster()).not.toBeInTheDocument();

  await wait(1);
  expect(title()).toBe(picked);
  expect(details()).toBeVisible();
  expect(poster()).toBeVisible();
});

test("only titles from the pool are shown, and a small pool reuses them", async () => {
  await open([
    entry(1, { genres: ["drama"] }),
    entry(2, { genres: ["drama"] }),
    entry(3, { genres: ["horror"] }),
    entry(4, { genres: ["drama"], released: "2999-01-01" }),
  ]);
  await press(button(/^Genres/));
  await press(button("Drama"));
  await press(button("Done"));

  await spin();

  const titles = await titlesUntilLanding();
  expect(titles).toHaveLength(10);
  expect(new Set(titles)).toEqual(new Set(["Movie 1", "Movie 2"]));
});

test("a pool of one movie spins on its title", async () => {
  await open([entry(1)]);
  await spin();

  expect(new Set(await titlesUntilLanding())).toEqual(new Set(["Movie 1"]));
  await wait(HOLD_MS);
  expect(details()).toBeVisible();
});

test("the poster of the picked movie loads once, while the titles change", async () => {
  await open([entry(1), entry(2), entry(3)]);
  await spin();

  const loading = screen.getByRole("img", { name: "Movie poster", hidden: true });
  const src = loading.getAttribute("src");
  expect(loading).toHaveAttribute("crossorigin", "anonymous");
  expect(poster()).not.toBeInTheDocument();
  await wait(1000);
  fireEvent.load(loading);
  await wait(SPIN_MS - 1000);

  expect(poster()).toBe(loading);
  expect(loading).toHaveAttribute("src", src);
  expect(screen.queryByText("Loading poster")).not.toBeInTheDocument();
  expect(src).toContain(`/movies/${title().replace("Movie ", "")}/`);
});

test("Spin again plays the animation too and does nothing until it ends", async () => {
  await open([entry(1), entry(2), entry(3)]);
  await spin();
  await wait(SPIN_MS);
  const seen = [title()];

  for (const _ of ["second", "third"]) {
    await press(button("Spin again"));
    expect(details()).not.toBeInTheDocument();
    await wait(1000);
    await press(button("Spin again"));
    await wait(SPIN_MS - 1000 - 1);
    await press(button("Spin again"));
    expect(details()).not.toBeInTheDocument();
    await wait(1);
    expect(details()).toBeVisible();
    seen.push(title());
  }

  expect(seen.toSorted()).toEqual(["Movie 1", "Movie 2", "Movie 3"]);
});

test.each([
  ["the button", "while titles change", 1000, pressBack],
  ["the phone's gesture", "while titles change", 1000, () => window.history.back()],
  ["the button", "while the picked title holds", 2500, pressBack],
])("leaving by %s %s keeps the picked movie and ends the spin", async (_, __, ms, back) => {
  const trakt = await open([entry(1), entry(2), entry(3)]);
  // An answered request leaves a keep-alive timer of the fake network behind.
  trakt.holdRatings();
  await spin();
  await wait(ms);

  await leave(back);
  const lastPick = button(/^Last pick/);
  const picked = lastPick.textContent.replace("Last pick ", "");

  await press(lastPick);
  expect(title()).toBe(picked);
  expect(details()).toBeVisible();
  const timers = vi.getTimerCount();
  await wait(SPIN_MS);
  expect(vi.getTimerCount()).toBe(timers);
  expect(title()).toBe(picked);
});

test("opening the last pick plays no animation", async () => {
  await open([entry(1), entry(2), entry(3)]);
  await spin();
  await wait(SPIN_MS);
  const picked = title();
  await leave(pressBack);

  await press(button(/^Last pick/));

  expect(title()).toBe(picked);
  expect(details()).toBeVisible();
});

test("with reduced motion the picked movie appears at once", async () => {
  await open([entry(1), entry(2), entry(3)]);
  reduceMotion();

  await spin();
  expect(details()).toBeVisible();
  const first = title();
  expect(heading()).toHaveAccessibleName(first);

  await press(button("Spin again"));
  expect(details()).toBeVisible();
  expect(title()).not.toBe(first);
});

test("a screen reader hears only the picked title, once", async () => {
  await open([entry(1), entry(2), entry(3)]);
  await spin();
  await wait(SPIN_MS);
  const live = heading();
  expect(live).toHaveAttribute("aria-live", "polite");

  await press(button("Spin again"));
  const heard: string[] = [];
  for (let ms = 0; ms <= SPIN_MS; ms += 10) {
    heard.push(screen.queryByRole("heading", { level: 1, name: /./ }) === null ? "" : title());
    await wait(10);
  }

  expect(heading()).toBe(live);
  expect(heard.filter((text, index) => text !== heard[index - 1])).toEqual(["", title()]);
});

test("Rate and Watched are off during the spin", async () => {
  await open([entry(1), entry(2)]);
  await spin();

  expect(button("Rate")).toBeDisabled();
  expect(button("Watched")).toBeDisabled();
  await wait(SPIN_MS - 1);
  expect(button("Watched")).toBeDisabled();

  await wait(1);
  expect(button("Watched")).toBeEnabled();
  expect(button("Rate")).toBeEnabled();
});

test("a watch not confirmed yet does not show on the button until the spin ends", async () => {
  const trakt = await open([entry(1)]);
  trakt.holdWrites();
  await spin();
  await wait(SPIN_MS);
  await press(button("Watched"));
  await press(button("Now"));

  await press(button("Spin again"));
  expect(button("Watched")).not.toHaveAccessibleDescription();
  await press(button("Spin again"));
  await wait(SPIN_MS);

  expect(button("Watched")).toHaveAccessibleDescription("Not on Trakt yet");
});
