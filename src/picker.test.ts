import { expect, test } from "vitest";
import { pool } from "./picker";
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
