import type { Movie } from "./movie";

export const pool = (movies: Movie[], today: string) =>
  movies.filter(({ released }) => released !== null && released <= today);

export const spin = (movies: Movie[], shown: number[], random: () => number) => {
  const round = movies.some(({ id }) => !shown.includes(id)) ? shown : [];
  const unseen = movies.filter(({ id }) => !round.includes(id));
  const others = unseen.filter(({ id }) => id !== shown.at(-1));
  const candidates = others.length > 0 ? others : unseen;
  const movie = candidates[Math.floor(random() * candidates.length)];
  return movie === undefined ? null : { movie, shown: [...round, movie.id] };
};
