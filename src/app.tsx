import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserHistory, RouterProvider } from "@tanstack/react-router";
import { createDevice } from "./device";
import { createAppRouter } from "./router";
import { createTrakt } from "./trakt";
import { createWatchRecorder } from "./watch-recorder";

export const createApp = (history = createBrowserHistory()) => {
  const device = createDevice();
  const trakt = createTrakt();
  const recorder = createWatchRecorder({ device, trakt });

  return (
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createAppRouter({ device, trakt, recorder }, history)} />
    </QueryClientProvider>
  );
};
