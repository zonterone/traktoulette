import { useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";

export const useSignOut = () => {
  const { device, trakt } = useRouteContext({ from: "__root__" });
  const queries = useQueryClient();

  return () => {
    trakt.forget();
    device.getState().forgetPicks();
    queries.clear();
  };
};
