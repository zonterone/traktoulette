import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router";
import type { DeviceStore } from "./device";
import type { ReelPlayer } from "./reel";
import { MovieCard } from "./screens/movie-card";
import { Settings } from "./screens/settings";
import { Setup } from "./screens/setup";
import { Start } from "./screens/start";
import type { Trakt } from "./trakt";
import { Shell } from "./ui/shell";
import type { WatchRecorder } from "./watch-recorder";

type Context = { device: DeviceStore; trakt: Trakt; recorder: WatchRecorder; reel: ReelPlayer };

const root = createRootRouteWithContext<Context>()({
  beforeLoad: ({ context, location }) => {
    if (context.device.getState().clientId === null && location.pathname !== "/setup") {
      throw redirect({ to: "/setup" });
    }
  },
  component: Shell,
});

const start = createRoute({ getParentRoute: () => root, path: "/", component: Start });
const setup = createRoute({ getParentRoute: () => root, path: "/setup", component: Setup });

const callback = createRoute({
  getParentRoute: () => root,
  path: "/callback",
  beforeLoad: ({ context }) => {
    // Not the router's search: it turns a code that looks like a number into one.
    context.trakt.finish(new URLSearchParams(window.location.search));
    throw redirect({ to: "/" });
  },
});

const movie = createRoute({
  getParentRoute: () => root,
  path: "/movie",
  beforeLoad: ({ context }) => {
    if (context.device.getState().lastPick === null) throw redirect({ to: "/" });
  },
  onLeave: ({ context }) => {
    context.reel.stop();
    context.recorder.sendNow();
  },
  component: MovieCard,
});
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

const routeTree = root.addChildren([start, setup, callback, movie, settings, unknown]);

export const createAppRouter = (context: Context, history: RouterHistory) =>
  createRouter({ routeTree, context, history });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
