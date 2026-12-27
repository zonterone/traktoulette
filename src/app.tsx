import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserHistory, RouterProvider } from "@tanstack/react-router";
import { createDevice } from "./device";
import { createAppRouter } from "./router";

export const createApp = (history = createBrowserHistory()) => (
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={createAppRouter(createDevice(), history)} />
  </QueryClientProvider>
);
