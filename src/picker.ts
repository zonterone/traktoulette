import type { Movie } from "./movie";

export const pool = (movies: Movie[], today: string) =>
  movies.filter(({ released }) => released !== null && released <= today);
