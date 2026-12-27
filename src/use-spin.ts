import { useRouteContext } from "@tanstack/react-router";
import { useStore } from "zustand";
import { pool, spin } from "./picker";
import { cutsTo } from "./reel";
import { today } from "./today";
import { useWatchlist } from "./use-watchlist";

export const useSpin = () => {
  const { device, reel } = useRouteContext({ from: "__root__" });
  const filters = useStore(device, (state) => state.filters);
  const { isSpinning, cut } = useStore(reel.state);
  const { data = [] } = useWatchlist();
  const movies = pool(data, today(), filters);

  return {
    size: movies.length,
    isSpinning,
    cut,
    spin: () => {
      if (reel.state.getState().isSpinning) return;
      device.getState().reload();
      const { shown, isWeighted, savePick } = device.getState();
      const pick = spin(movies, shown, Math.random, isWeighted);
      if (pick === null) return;
      reel.play(cutsTo(pick.movie, movies, Math.random));
      savePick(pick);
    },
  };
};
