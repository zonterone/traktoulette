import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserHistory, RouterProvider } from "@tanstack/react-router";
import { createDevice } from "./device";
import { createRecorder } from "./recorder";
import { createReel } from "./reel";
import { createAppRouter } from "./router";
import { createTrakt } from "./trakt";

const createQueries = () =>
  new QueryClient({ defaultOptions: { queries: { networkMode: "always", retry: false, gcTime: Infinity } } });

export const createApp = (history = createBrowserHistory()) => {
  const device = createDevice();
  const trakt = createTrakt();
  const recorder = createRecorder({ device, trakt });

  return (
    <QueryClientProvider client={createQueries()}>
      <RouterProvider router={createAppRouter({ device, trakt, recorder, reel: createReel() }, history)} />
    </QueryClientProvider>
  );
};
