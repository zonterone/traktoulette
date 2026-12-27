import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { orThrow } from "./or-throw";

export const useImdbRating = (id: number) => {
  const { trakt } = useRouteContext({ from: "__root__" });
  const { data = null } = useQuery({
    queryKey: ["imdb-rating", id],
    queryFn: () => orThrow(trakt.imdbRating(id)),
    staleTime: Infinity,
  });
  return data;
};
