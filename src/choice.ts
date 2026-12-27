// `watchedAt: null` is a new score for a movie already marked watched.
export type Choice = { movieId: number; watchedAt: string | null; score: number | null };
