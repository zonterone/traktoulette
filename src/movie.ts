import { P } from "ts-pattern";

const optionalText = P.union(P.string, null);
const optionalNumber = P.union(P.number, null);

export const moviePattern = {
  id: P.number,
  slug: optionalText,
  title: P.string,
  year: optionalNumber,
  released: optionalText,
  runtimeMinutes: optionalNumber,
  genres: P.array(P.string),
  ratingPercent: optionalNumber,
  overview: optionalText,
  trailer: optionalText,
  poster: optionalText,
  addedAtMs: optionalNumber,
} as const;
export type Movie = P.infer<typeof moviePattern>;
