import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useStore } from "zustand";

export const LastPick = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const navigate = useNavigate();
  const movie = useStore(device, (state) => state.lastPick);
  if (movie === null) return null;

  return (
    <button
      type="button"
      onClick={() => void navigate({ to: "/movie" })}
      className="flex block-21 inline-full flex-none items-center gap-3 border-bs-2 border-panel bg-ground px-5 text-start"
    >
      {movie.poster !== null && (
        <img
          crossOrigin="anonymous"
          src={movie.poster}
          alt=""
          className="block-15 inline-10 flex-none bg-panel object-cover"
        />
      )}
      <span className="flex-1 leading-[1.3]">
        <span className="block text-caption text-muted">Last pick</span>{" "}
        <span className="block overflow-clip text-lead font-semibold text-ellipsis whitespace-nowrap">{movie.title}</span>
      </span>
      <svg aria-hidden="true" className="flex-none" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );
};
