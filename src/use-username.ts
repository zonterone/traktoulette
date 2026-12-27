import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";

export const useUsername = () => {
  const { trakt } = useRouteContext({ from: "__root__" });
  const { data } = useQuery({
    queryKey: ["username"],
    queryFn: async () => {
      const result = await trakt.username();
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
