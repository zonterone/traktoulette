import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";

export const useImdbRating = (id: number) => {
  const { trakt } = useRouteContext({ from: "__root__" });
  const { data = null } = useQuery({
    queryKey: ["imdb-rating", id],
    queryFn: async () => {
      const result = await trakt.imdbRating(id);
      if (result.isErr()) throw new Error(result.error);
      return result.value;
    },
    networkMode: "always",
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
};
