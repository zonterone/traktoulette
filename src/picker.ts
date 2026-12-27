import { P } from "ts-pattern";
import type { Movie } from "./movie";

const optionalNumber = P.union(P.number, null);

export const filtersPattern = {
  genres: P.array(P.string),
  fromYear: optionalNumber,
  toYear: optionalNumber,
  maxMinutes: optionalNumber,
  minPercent: optionalNumber,
} as const;
export type Filters = P.infer<typeof filtersPattern>;

export const NO_FILTERS: Filters = {
  genres: [],
  fromYear: null,
  toYear: null,
  maxMinutes: null,
  minPercent: null,
};

const isAtLeast = (value: number | null, min: number | null) => min === null || (value !== null && value >= min);
const isAtMost = (value: number | null, max: number | null) => max === null || (value !== null && value <= max);

const matches = (movie: Movie, { genres, fromYear, toYear, maxMinutes, minPercent }: Filters) =>
  (genres.length === 0 || movie.genres.some((genre) => genres.includes(genre))) &&
  isAtLeast(movie.year, fromYear) &&
  isAtMost(movie.year, toYear) &&
  isAtMost(movie.runtimeMinutes, maxMinutes) &&
  isAtLeast(movie.ratingPercent, minPercent);

export const pool = (movies: Movie[], today: string, filters: Filters) =>
  movies.filter((movie) => movie.released !== null && movie.released <= today && matches(movie, filters));

const OLDEST_WEIGHT = 3;

const waiting = (movies: Movie[]) => {
  const dates = movies.map(({ addedAtMs }) => addedAtMs).filter((date) => date !== null);
  const newest = Math.max(...dates);
  const span = newest - Math.min(...dates);
  return ({ addedAtMs }: Movie) =>
    addedAtMs === null || span === 0 ? 1 : 1 + ((OLDEST_WEIGHT - 1) * (newest - addedAtMs)) / span;
};

const pick = (movies: Movie[], weigh: (movie: Movie) => number, random: () => number) => {
  let left = random() * movies.reduce((sum, movie) => sum + weigh(movie), 0);
  const picked = movies.find((movie) => {
    left -= weigh(movie);
    return left < 0;
  });
  // Rounding in the sum can leave a little even after the last movie.
  return picked ?? movies.at(-1);
};

export const spin = (movies: Movie[], shown: number[], random: () => number, isWeighted: boolean) => {
  const isOver = movies.every(({ id }) => shown.includes(id));
  const round = isOver ? shown.filter((id) => !movies.some((movie) => movie.id === id)) : shown;
  const unseen = movies.filter(({ id }) => !round.includes(id));
  const others = unseen.filter(({ id }) => id !== shown.at(-1));
  const movie = pick(others.length > 0 ? others : unseen, isWeighted ? waiting(movies) : () => 1, random);
  return movie === undefined ? null : { movie, shown: [...round, movie.id] };
};
