import { createHash } from "node:crypto";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test, vi } from "vitest";
import { server } from "../test/server";

const ORIGIN = "https://roulette.example.org";

const page = (build: string) => `<title>Build ${build}</title>`;
const script = (build: string) => `run("${build}")`;

const shell = (build: string) => ({
  build,
  page: page(build),
  files: [
    {
      path: `/assets/${build}.js`,
      integrity: `sha256-${createHash("sha256").update(script(build)).digest("base64")}`,
    },
  ],
});

const phone = () => {
  const stores = new Map<string, Map<string, Response>>();
  const registration: { installing: string | null; waiting: string | null } = { installing: null, waiting: null };
  const href = (request: string | Request) =>
    new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, store);
      return {
        match: async (request: string | Request) => store.get(href(request))?.clone(),
        put: async (request: string | Request, response: Response) => void store.set(href(request), response),
        delete: async (request: string | Request) => store.delete(href(request)),
        keys: async () => [...store.keys()].map((url) => new Request(url)),
        addAll: async (requests: Request[]) => {
          const answers = await Promise.all(
            requests.map(async (request) => ({ request, response: await fetch(request) })),
          );
          for (const { request, response } of answers) store.set(href(request), response);
        },
      };
    },
  };

  const worker = async (build: string) => {
    const scope = Object.assign(new EventTarget(), {
      location: { origin: ORIGIN },
      clients: { claim: async () => {} },
      skipWaiting: vi.fn(async () => {}),
      registration,
    });
    vi.resetModules();
    vi.stubGlobal("self", scope);
    vi.stubGlobal("caches", caches);
    vi.stubGlobal("SHELL", shell(build));
    await import("./sw");

    const send = async (type: string, details: object = {}) => {
      const work: Promise<unknown>[] = [];
      const answers: Promise<Response>[] = [];
      scope.dispatchEvent(
        Object.assign(new Event(type), details, {
          waitUntil: (promise: Promise<unknown>) => void work.push(promise),
          respondWith: (answer: Promise<Response>) => void answers.push(answer),
        }),
      );
      const [response] = await Promise.all(answers);
      await Promise.all(work);
      return response;
    };

    const ask = (url: string, details: { mode?: string; destination?: string; method?: string } = {}) => {
      const { method = "GET", ...rest } = details;
      const request = new Request(new URL(url, ORIGIN), { method });
      for (const [name, value] of Object.entries(rest)) Object.defineProperty(request, name, { value });
      return send("fetch", { request });
    };

    return {
      skipWaiting: scope.skipWaiting,
      install: () => send("install"),
      activate: () => send("activate"),
      message: (data: unknown) => send("message", { data }),
      ask,
      open: async (path: string) => (await ask(path, { mode: "navigate", destination: "document" }))?.text(),
    };
  };

  return { worker, registration, kept: () => [...stores.values()].flatMap((store) => [...store.keys()]) };
};

const publish = (build: string) =>
  server.use(
    http.get(`${ORIGIN}/*`, ({ request }) =>
      new URL(request.url).pathname === `/assets/${build}.js`
        ? new HttpResponse(script(build), { headers: { "Content-Type": "text/javascript" } })
        : HttpResponse.html(page(build)),
    ),
  );

const goOffline = () => server.use(http.get("*", () => HttpResponse.error()));

beforeEach(() => publish("A"));

test("after one visit every address of the app opens offline", async () => {
  const worker = await phone().worker("A");
  await worker.install();
  await worker.activate();

  goOffline();

  expect(await worker.open("/")).toBe(page("A"));
  expect(await worker.open("/movie")).toBe(page("A"));
  expect(await (await worker.ask("/assets/A.js"))?.text()).toBe(script("A"));
});

const POSTER = "https://media.trakt.tv/movies/1/medium/poster.webp";
const image = { mode: "cors", destination: "image" };

const servePosters = () => {
  const asked: string[] = [];
  server.use(
    http.get("https://media.trakt.tv/*", ({ request }) => {
      asked.push(request.url);
      return new HttpResponse(`picture ${request.url}`, { headers: { "Content-Type": "image/webp" } });
    }),
  );
  return asked;
};

test("a poster seen once comes from the phone, not from Trakt", async () => {
  const asked = servePosters();
  const worker = await phone().worker("A");
  await worker.ask(POSTER, image);

  expect(await (await worker.ask(POSTER, image))?.text()).toBe(`picture ${POSTER}`);
  expect(asked).toEqual([POSTER]);
});

test("only the last 200 posters are kept", async () => {
  servePosters();
  const { worker: start, kept } = phone();
  const worker = await start("A");
  const posters = Array.from({ length: 203 }, (_, id) => `https://media.trakt.tv/movies/${id}/medium/poster.webp`);

  for (const poster of posters) await worker.ask(poster, image);

  expect(kept()).toEqual(posters.slice(3));
});

test("an answer that is not a picture is not kept", async () => {
  server.use(http.get("https://media.trakt.tv/*", () => new HttpResponse("<h1>Not found</h1>", { status: 404 })));
  const { worker: start, kept } = phone();
  const worker = await start("A");

  expect((await worker.ask(POSTER, image))?.status).toBe(404);
  expect(kept()).toEqual([]);
});

test("a picture loaded without CORS is left to the browser", async () => {
  const asked = servePosters();
  const worker = await phone().worker("A");

  expect(await worker.ask(POSTER, { mode: "no-cors", destination: "image" })).toBeUndefined();
  expect(asked).toEqual([]);
});

test("Trakt data, tokens and sign-in answers are never kept", async () => {
  const { worker: start, kept } = phone();
  const worker = await start("A");
  await worker.install();
  await worker.activate();
  const shellOnly = kept();

  expect(await worker.ask("https://api.trakt.tv/sync/watchlist/movies/added/asc", { mode: "cors" })).toBeUndefined();
  expect(await worker.ask("https://auth.trakt.tv/oauth/token", { mode: "cors", method: "POST" })).toBeUndefined();
  expect(await worker.open("/callback?code=secret&state=1")).toBe(page("A"));

  expect(kept()).toEqual(shellOnly);
  expect(shellOnly).toEqual([`${ORIGIN}/assets/A.js`, `${ORIGIN}/`]);
});

test("a new version waits, and the running one stays whole until it takes over", async () => {
  const { worker: start, kept } = phone();
  const old = await start("A");
  await old.install();
  await old.activate();

  publish("B");
  const next = await start("B");
  await next.install();
  expect(next.skipWaiting).not.toHaveBeenCalled();
  goOffline();
  expect(await old.open("/")).toBe(page("A"));
  expect(await (await old.ask("/assets/A.js"))?.text()).toBe(script("A"));

  await next.message("activate");
  expect(next.skipWaiting).toHaveBeenCalledOnce();
  await next.activate();
  expect(await next.open("/")).toBe(page("B"));
  expect(await (await next.ask("/assets/B.js"))?.text()).toBe(script("B"));
  expect(kept()).toEqual([`${ORIGIN}/assets/B.js`, `${ORIGIN}/`]);
});

test("a new version keeps the posters", async () => {
  const asked = servePosters();
  const { worker: start } = phone();
  const old = await start("A");
  await old.install();
  await old.activate();
  await old.ask(POSTER, image);

  publish("B");
  const next = await start("B");
  await next.install();
  await next.activate();

  expect(await (await next.ask(POSTER, image))?.text()).toBe(`picture ${POSTER}`);
  expect(asked).toEqual([POSTER]);
});

test("a half-published version is refused", async () => {
  server.use(http.get(`${ORIGIN}/*`, () => HttpResponse.html(page("B"))));
  const next = await phone().worker("B");

  await expect(next.install()).rejects.toThrow();
});

test("a page that the host adds scripts to does not stop a new version", async () => {
  server.use(
    http.get(`${ORIGIN}/`, () => HttpResponse.html(`${page("A")}<script src="https://host.example/beacon.js"></script>`)),
  );
  const worker = await phone().worker("A");
  await worker.install();
  await worker.activate();

  expect(await worker.open("/")).toBe(page("A"));
});

test("taking over leaves alone a still newer version that is being downloaded", async () => {
  const { worker: start, registration } = phone();
  publish("B");
  const next = await start("B");
  await next.install();
  publish("C");
  const newest = await start("C");
  await newest.install();

  registration.waiting = "C";
  await next.activate();
  goOffline();

  expect(await newest.open("/")).toBe(page("C"));
});
