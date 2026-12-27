import { expect, test } from "vitest";
import { NO_FILTERS, pool } from "./picker";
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
