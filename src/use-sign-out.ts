import { useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { fromAsyncThrowable } from "neverthrow";

// The name of the store in src/worker/sw.ts, which cannot share code with the app.
const dropPosters = fromAsyncThrowable(() => caches.delete("posters"), (error) => error);

export const useSignOut = () => {
  const { device, trakt, recorder } = useRouteContext({ from: "__root__" });
  const queries = useQueryClient();

  return () => {
    trakt.forget();
    recorder.forget();
    device.getState().forgetPicks();
    queries.clear();
    void dropPosters().orTee(console.error);
  };
};
