import type { Movie } from "./movie";

export type Filters = {
  genres: string[];
  fromYear: number | null;
  toYear: number | null;
  maxMinutes: number | null;
  minPercent: number | null;
};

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

export const spin = (movies: Movie[], shown: number[], random: () => number) => {
  const isOver = movies.every(({ id }) => shown.includes(id));
  const round = isOver ? shown.filter((id) => !movies.some((movie) => movie.id === id)) : shown;
  const unseen = movies.filter(({ id }) => !round.includes(id));
  const others = unseen.filter(({ id }) => id !== shown.at(-1));
  const candidates = others.length > 0 ? others : unseen;
  const movie = candidates[Math.floor(random() * candidates.length)];
  return movie === undefined ? null : { movie, shown: [...round, movie.id] };
};
