import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { orThrow } from "./or-throw";

export const useUsername = () => {
  const { trakt } = useRouteContext({ from: "__root__" });
  const { data } = useQuery({
    queryKey: ["username"],
    queryFn: () => orThrow(trakt.username()),
    staleTime: Infinity,
  });
  return data;
};
