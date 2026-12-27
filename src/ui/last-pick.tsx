import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useStore } from "zustand";
import { Row } from "./row";

export const LastPick = () => {
  const { device } = useRouteContext({ from: "__root__" });
  const navigate = useNavigate();
  const movie = useStore(device, (state) => state.lastPick);
  if (movie === null) return null;

  return (
    <Row label="Last pick" title={movie.title} onClick={() => void navigate({ to: "/movie" })}>
      {movie.poster !== null && (
        <img
          crossOrigin="anonymous"
          src={movie.poster}
          alt=""
          className="block-15 inline-10 flex-none bg-panel object-cover"
        />
      )}
    </Row>
  );
};
