import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserHistory, RouterProvider } from "@tanstack/react-router";
import { createDevice } from "./device";
import { createReel } from "./reel";
import { createAppRouter } from "./router";
import { createTrakt } from "./trakt";

export const createApp = (history = createBrowserHistory()) => (
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider
      router={createAppRouter({ device: createDevice(), trakt: createTrakt(), reel: createReel() }, history)}
    />
  </QueryClientProvider>
);
