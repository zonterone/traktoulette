import { useRouteContext } from "@tanstack/react-router";
import { useStore } from "zustand";
import { pool, spin } from "./picker";
import { today } from "./today";
import { useWatchlist } from "./use-watchlist";

export const useSpin = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const filters = useStore(device, (state) => state.filters);
  const { data = [] } = useWatchlist();
  const movies = pool(data, today(), filters);

  return {
    size: movies.length,
    spin: () => {
      const { shown, isWeighted, savePick } = device.getState();
      const pick = spin(movies, shown, Math.random, isWeighted);
      if (pick !== null) savePick(pick);
    },
  };
};
