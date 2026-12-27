import { isMatching, P } from "ts-pattern";

const watch = { movieId: P.number, watchedAt: P.string, score: P.union(P.number, null) } as const;
const newScore = { movieId: P.number, watchedAt: null, score: P.number } as const;

export const choicePattern = P.union(watch, newScore);
export type Choice = P.infer<typeof choicePattern>;

export const isChoice = isMatching(choicePattern);
