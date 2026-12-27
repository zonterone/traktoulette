import type { Movie } from "../movie";

export const movie = (details: Partial<Movie> = {}): Movie => ({
  id: 1,
  slug: "paper-weather",
  title: "Paper Weather",
  year: 2020,
  released: "2020-05-01",
  runtimeMinutes: 104,
  genres: ["drama"],
  ratingPercent: 72,
  overview: "A letter arrives forty years late.",
  trailer: "https://youtube.com/watch?v=paperweather",
  poster: "https://media.trakt.tv/movies/1/thumb/poster.webp",
  addedAtMs: Date.UTC(2026, 0, 15),
  ...details,
});
