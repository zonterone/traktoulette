import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { useStore } from "zustand";

const FRESH_MS = 5 * 60 * 1000;

export const useWatchlist = ({ enabled = true } = {}) => {
  const { trakt, recorder } = useRouteContext({ from: "__root__" });
  const confirmedAtMs = useStore(recorder.recording, (state) => state.confirmedAtMs);
  return useQuery({
    queryKey: ["watchlist"],
    queryFn: async () => {
      const result = await trakt.watchlist();
      if (result.isErr()) throw new Error(result.error);
      return result.value;
    },
    // Not a cache edit: a reload that overlaps the writes would bring the movie back.
    select: (movies) =>
      movies.filter(({ id, addedAtMs }) => {
        const watchedAtMs = confirmedAtMs[id];
        return watchedAtMs === undefined || (addedAtMs !== null && addedAtMs > watchedAtMs);
      }),
    enabled,
    networkMode: "always",
    retry: false,
    staleTime: FRESH_MS,
    gcTime: Infinity,
  });
};
