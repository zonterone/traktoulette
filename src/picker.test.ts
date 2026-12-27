import { expect, test } from "vitest";
import type { Movie } from "./movie";
import { NO_FILTERS, pool, spin } from "./picker";
import { movie } from "./test/movie";

const TODAY = "2026-12-27";

test.each([
  ["long ago", "1927-01-10"],
  ["yesterday", "2026-12-26"],
  ["today", "2026-12-27"],
])("a movie released %s is in the pool", (_, released) => {
  const candidate = movie({ released });

  expect(pool([candidate], TODAY, NO_FILTERS)).toEqual([candidate]);
});

test.each([
  ["comes out tomorrow", "2026-12-28"],
  ["comes out next year", "2027-01-01"],
  ["has no release date", null],
])("a movie that %s is left out of the pool", (_, released) => {
  const ready = movie({ id: 2 });

  expect(pool([movie({ released }), ready], TODAY, NO_FILTERS)).toEqual([ready]);
});

test("a movie that lacks every detail but the release date is in the pool", () => {
  const bare = movie({
    slug: null,
    year: null,
    runtimeMinutes: null,
    genres: [],
    ratingPercent: null,
    overview: null,
    trailer: null,
    poster: null,
    addedAtMs: null,
  });

  expect(pool([bare], TODAY, NO_FILTERS)).toEqual([bare]);
});

test("a movie with any of the chosen genres matches", () => {
  const drama = movie({ id: 1, genres: ["drama", "history"] });
  const thriller = movie({ id: 2, genres: ["thriller"] });
  const comedy = movie({ id: 3, genres: ["comedy"] });
  const unknown = movie({ id: 4, genres: [] });

  expect(
    pool([drama, thriller, comedy, unknown], TODAY, { ...NO_FILTERS, genres: ["drama", "thriller"] }),
  ).toEqual([drama, thriller]);
});

test.each([
  ["from 1990", { fromYear: 1990 }, "year", [1989, 1990, 2020]],
  ["to 1999", { toYear: 1999 }, "year", [2000, 1999, 1950]],
  ["up to 130 minutes", { maxMinutes: 130 }, "runtimeMinutes", [131, 130, 80]],
  ["rated 70% or more", { minPercent: 70 }, "ratingPercent", [69, 70, 95]],
])("%s includes the chosen value and leaves out a movie without it", (_, filter, detail, [outside, chosen, inside]) => {
  const watchlist = [outside, chosen, inside, null].map((value, id) => movie({ id, [detail]: value }));

  expect(pool(watchlist, TODAY, { ...NO_FILTERS, ...filter }).map(({ id }) => id)).toEqual([1, 2]);
});

test("a movie has to match every filter", () => {
  const filters = { genres: ["drama"], fromYear: 1990, toYear: 1999, maxMinutes: 130, minPercent: 70 };
  const match = { genres: ["drama"], year: 1995, runtimeMinutes: 120, ratingPercent: 80 };
  const watchlist = [
    movie({ id: 1, ...match }),
    movie({ id: 2, ...match, genres: ["comedy"] }),
    movie({ id: 3, ...match, year: 1985 }),
    movie({ id: 4, ...match, year: 2005 }),
    movie({ id: 5, ...match, runtimeMinutes: 150 }),
    movie({ id: 6, ...match, ratingPercent: 60 }),
    movie({ id: 7, ...match, released: "2999-01-01" }),
  ];

  expect(pool(watchlist, TODAY, filters).map(({ id }) => id)).toEqual([1]);
});

test("missing data matters only to the filter that needs it", () => {
  const undated = movie({ year: null, runtimeMinutes: null, ratingPercent: null });

  expect(pool([undated], TODAY, { ...NO_FILTERS, genres: ["drama"] })).toEqual([undated]);
});

test("an empty watchlist gives an empty pool", () => {
  expect(pool([], TODAY, NO_FILTERS)).toEqual([]);
});

const first = () => 0;
const last = () => 0.999;

const movies = (count: number) => Array.from({ length: count }, (_, index) => movie({ id: index + 1 }));

const spins = (count: number, candidates: Movie[], random: () => number) =>
  Array.from({ length: count }).reduce<number[]>(
    (shown) => spin(candidates, shown, random, false)?.shown ?? shown,
    [],
  );

test.each([
  [0, 1],
  [0.249, 1],
  [0.25, 2],
  [0.5, 3],
  [0.999, 4],
])("with %f from the source of randomness a spin of four movies picks number %i", (value, id) => {
  expect(spin(movies(4), [], () => value, false)?.movie).toEqual(movie({ id }));
});

test.each([
  ["lowest", first, [1, 2, 3]],
  ["highest", last, [3, 2, 1]],
])("with the %s random number no movie repeats until all have been shown", (_, random, order) => {
  expect(spins(3, movies(3), random)).toEqual(order);
});

test.each([
  ["lowest", [2, 3, 1], first, 2],
  ["highest", [2, 1, 3], last, 2],
])("with the %s random number a new round after %j does not open with the movie just shown", (_, shown, random, id) => {
  expect(spin(movies(3), shown, random, false)).toEqual({ movie: movie({ id }), shown: [id] });
});

test("a pool of one gives the same movie every time", () => {
  const only = movie();

  expect(spin([only], [], first, false)).toEqual({ movie: only, shown: [1] });
  expect(spin([only], [1], first, false)).toEqual({ movie: only, shown: [1] });
});

test("a round goes on when the pool changes: only movies not shown yet come up", () => {
  expect(spin([...movies(2), movie({ id: 7 })], [1, 9, 2], first, false)).toEqual({
    movie: movie({ id: 7 }),
    shown: [1, 9, 2, 7],
  });
});

test("an empty pool gives no movie", () => {
  expect(spin([], [1], first, false)).toBeNull();
});

test("a new round in a narrow pool still remembers the movies outside it", () => {
  expect(spin(movies(2), [7, 1, 9, 2], first, false)).toEqual({ movie: movie({ id: 1 }), shown: [7, 9, 1] });
});

const DRAWS = 600;

const tally = (candidates: Movie[], shown: number[], isWeighted: boolean) => {
  const picks = Array.from(
    { length: DRAWS },
    (_, index) => spin(candidates, shown, () => (index + 0.5) / DRAWS, isWeighted)?.movie.id,
  );
  return candidates.map(({ id }) => picks.filter((pick) => pick === id).length);
};

const added = (...dates: (string | null)[]) =>
  dates.map((date, index) => movie({ id: index + 1, addedAtMs: date === null ? null : Date.parse(date) }));

const threeYears = added("2024-01-01", "2025-01-01", "2026-01-01");

test("the longer a movie has waited the likelier it is, up to three times the newest", () => {
  const [oldest = 0, middle = 0, newest = 0] = tally(threeYears, [], true);

  expect([oldest, newest]).toEqual([300, 100]);
  expect(middle).toBeGreaterThan(195);
  expect(middle).toBeLessThan(205);
});

test("with weighting off every movie has an equal chance", () => {
  expect(tally(threeYears, [], false)).toEqual([200, 200, 200]);
});

test("movies added at the same time have equal chances", () => {
  expect(tally(added("2025-01-01", "2025-01-01", "2025-01-01"), [], true)).toEqual([200, 200, 200]);
});

test("a movie without an added date is as likely as the newest", () => {
  expect(tally(added("2024-01-01", "2026-01-01", null), [], true)).toEqual([360, 120, 120]);
});

test("the movies already shown do not change how the rest compare", () => {
  const [shown = 0, middle = 0, newest = 0] = tally(threeYears, [1], true);

  expect(shown).toBe(0);
  expect(middle / newest).toBeCloseTo(2, 1);
});
