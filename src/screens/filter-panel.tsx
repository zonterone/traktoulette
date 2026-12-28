import { useRouteContext } from "@tanstack/react-router";
import { useId } from "react";
import { useStore } from "zustand";
import { type FilterKey, options, titles } from "../filters";
import { NO_FILTERS, pool } from "../picker";
import { thisYear, today } from "../today";
import { Cell } from "../ui/cell";
import { TextAction } from "../ui/text-action";
import { useWatchlist } from "../use-watchlist";

type Props = { filter: FilterKey; onClose: () => void };

export const FilterPanel = ({ filter, onClose }: Props) => {
  const title = useId();
  const { device } = useRouteContext({ from: "__root__" });
  const { filters, saveFilters } = useStore(device);
  const { data = [] } = useWatchlist({ enabled: false });
  const movies = pool(data, today(), NO_FILTERS);
  const genres = movies.flatMap((movie) => movie.genres);
  const size = pool(data, today(), filters).length;

  return (
    <div className="absolute inset-x-0 inset-be-0 flex max-block-[58%] flex-col border-bs-2 border-signal bg-ground px-5 pbs-1 pbe-3">
      <div className="mbe-1 flex items-center justify-between">
        <h2 id={title} className="text-ui font-semibold">{titles[filter]}</h2>
        <TextAction label={movies.length === 0 ? "Done" : `Done (${size})`} onClick={onClose} />
      </div>
      <div
        role="group"
        aria-labelledby={title}
        className="flex min-block-0 flex-wrap gap-2 overflow-y-auto overscroll-contain [scrollbar-width:none]"
      >
        {options(filter, filters, genres, thisYear()).map(({ label, isOn, change }) => (
          <div key={label} className="min-inline-18 flex-[1_0_auto]">
            <Cell label={label} isOn={isOn} onClick={() => saveFilters(change)} />
          </div>
        ))}
      </div>
    </div>
  );
};
