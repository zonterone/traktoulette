export type Movie = {
  id: number;
  slug: string | null;
  title: string;
  year: number | null;
  released: string | null;
  runtimeMinutes: number | null;
  genres: string[];
  ratingPercent: number | null;
  overview: string | null;
  trailer: string | null;
  poster: string | null;
  addedAtMs: number | null;
};
