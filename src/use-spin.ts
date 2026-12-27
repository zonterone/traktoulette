import { useRouteContext } from "@tanstack/react-router";
import { pool, spin } from "./picker";
import { today } from "./today";
import { useWatchlist } from "./use-watchlist";

export const useSpin = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const { data } = useWatchlist();
  const movies = data === undefined ? [] : pool(data, today());

  return {
    size: movies.length,
    spin: () => {
      const { shown, savePick } = device.getState();
      const pick = spin(movies, shown, Math.random);
      if (pick !== null) savePick(pick);
    },
  };
};
