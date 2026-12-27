import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router";
import type { DeviceStore } from "./device";
import { MovieCard } from "./screens/movie-card";
import { Settings } from "./screens/settings";
import { Setup } from "./screens/setup";
import { Start } from "./screens/start";
import { Shell } from "./ui/shell";

const root = createRootRouteWithContext<{ device: DeviceStore }>()({
  beforeLoad: ({ context, location }) => {
    if (context.device.getState().clientId === null && location.pathname !== "/setup") {
      throw redirect({ to: "/setup" });
    }
  },
  component: Shell,
});

const start = createRoute({ getParentRoute: () => root, path: "/", component: Start });
const setup = createRoute({ getParentRoute: () => root, path: "/setup", component: Setup });

const movie = createRoute({ getParentRoute: () => root, path: "/movie", component: MovieCard });
const settings = createRoute({
  getParentRoute: () => root,
  path: "/settings",
  component: Settings,
});
const unknown = createRoute({
  getParentRoute: () => root,
  path: "$",
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});

const routeTree = root.addChildren([start, setup, movie, settings, unknown]);

export const createAppRouter = (device: DeviceStore, history: RouterHistory) =>
  createRouter({ routeTree, context: { device }, history });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
