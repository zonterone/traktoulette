import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";

const FRESH_MS = 5 * 60 * 1000;

export const useWatchlist = ({ enabled = true } = {}) => {
  const { trakt } = useRouteContext({ from: "__root__" });
  return useQuery({
    queryKey: ["watchlist"],
    queryFn: async () => {
      const result = await trakt.watchlist();
      if (result.isErr()) throw new Error(result.error);
      return result.value;
    },
    enabled,
    networkMode: "always",
    retry: false,
    staleTime: FRESH_MS,
    gcTime: Infinity,
  });
};
