import { expect, test } from "vitest";
import type { Movie } from "./movie";
import { pool, spin } from "./picker";
import { movie } from "./test/movie";

const TODAY = "2026-12-27";

test.each([
  ["long ago", "1927-01-10"],
  ["yesterday", "2026-12-26"],
  ["today", "2026-12-27"],
])("a movie released %s is in the pool", (_, released) => {
  const candidate = movie({ released });

  expect(pool([candidate], TODAY)).toEqual([candidate]);
});

test.each([
  ["comes out tomorrow", "2026-12-28"],
  ["comes out next year", "2027-01-01"],
  ["has no release date", null],
])("a movie that %s is left out of the pool", (_, released) => {
  const ready = movie({ id: 2 });

  expect(pool([movie({ released }), ready], TODAY)).toEqual([ready]);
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

  expect(pool([bare], TODAY)).toEqual([bare]);
});

test("an empty watchlist gives an empty pool", () => {
  expect(pool([], TODAY)).toEqual([]);
});

const first = () => 0;
const last = () => 0.999;

const movies = (count: number) => Array.from({ length: count }, (_, index) => movie({ id: index + 1 }));

const spins = (count: number, candidates: Movie[], random: () => number) =>
  Array.from({ length: count }).reduce<number[]>(
    (shown) => spin(candidates, shown, random)?.shown ?? shown,
    [],
  );

test.each([
  [0, 1],
  [0.249, 1],
  [0.25, 2],
  [0.5, 3],
  [0.999, 4],
])("with %f from the source of randomness a spin of four movies picks number %i", (value, id) => {
  expect(spin(movies(4), [], () => value)?.movie).toEqual(movie({ id }));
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
  expect(spin(movies(3), shown, random)).toEqual({ movie: movie({ id }), shown: [id] });
});

test("a pool of one gives the same movie every time", () => {
  const only = movie();

  expect(spin([only], [], first)).toEqual({ movie: only, shown: [1] });
  expect(spin([only], [1], first)).toEqual({ movie: only, shown: [1] });
});

test("a round goes on when the pool changes: only movies not shown yet come up", () => {
  expect(spin([...movies(2), movie({ id: 7 })], [1, 9, 2], first)).toEqual({
    movie: movie({ id: 7 }),
    shown: [1, 9, 2, 7],
  });
});

test("an empty pool gives no movie", () => {
  expect(spin([], [1], first)).toBeNull();
});
