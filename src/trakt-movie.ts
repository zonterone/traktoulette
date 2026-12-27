import { isMatching, P } from "ts-pattern";
import type { Movie } from "./movie";

const unchecked = P.optional(P._);

const isMovieEntry = isMatching({
  type: "movie",
  listed_at: unchecked,
  movie: {
    ids: { trakt: P.number, slug: unchecked },
    title: P.string.minLength(1),
    year: unchecked,
    released: unchecked,
    runtime: unchecked,
    genres: unchecked,
    rating: unchecked,
    votes: unchecked,
    overview: unchecked,
    trailer: unchecked,
    images: unchecked,
  },
});

const hasPosters = isMatching({ poster: P.array(P._) });

const hasImdb = isMatching({ imdb: { rating: P.number, votes: P.number } });

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

const positive = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);

const date = (value: unknown) => text(value)?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;

const time = (value: unknown) => {
  const ms = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isNaN(ms) ? null : ms;
};

const link = (value: unknown) => {
  const url = text(value);
  return url !== null && /^https?:\/\//.test(url) ? url : null;
};

const slugs = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((slug: unknown): slug is string => typeof slug === "string" && slug !== "none")
    : [];

const percent = (rating: unknown, votes: unknown) => {
  const score = votes === 0 ? null : positive(rating);
  return score === null ? null : Math.round(score * 10);
};

const firstPoster = (images: unknown) => {
  const address = hasPosters(images) ? text(images.poster[0]) : null;
  if (address === null) return null;
  return (link(address) ?? `https://${address}`).replace("/thumb/", "/medium/");
};

export const traktPage = ({ slug, id }: Movie) => `https://app.trakt.tv/movies/${slug ?? id}`;

export const parseImdbRating = (ratings: unknown) => {
  if (!hasImdb(ratings) || ratings.imdb.votes === 0) return null;
  return positive(ratings.imdb.rating);
};

export const parseEntry = (entry: unknown): Movie | null => {
  if (!isMovieEntry(entry)) return null;
  const { movie, listed_at } = entry;
  return {
    id: movie.ids.trakt,
    slug: text(movie.ids.slug),
    title: movie.title,
    year: positive(movie.year),
    released: date(movie.released),
    runtimeMinutes: positive(movie.runtime),
    genres: slugs(movie.genres),
    ratingPercent: percent(movie.rating, movie.votes),
    overview: text(movie.overview),
    trailer: link(movie.trailer),
    poster: firstPoster(movie.images),
    addedAtMs: time(listed_at),
  };
};
