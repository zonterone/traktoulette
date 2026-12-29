declare const self: ServiceWorkerGlobalScope;
declare const SHELL: { build: string; page: string; files: { path: string; integrity: string }[] };

const CURRENT = `shell-${SHELL.build}`;
const POSTERS = "posters";
const POSTER_LIMIT = 200;

const paths = new Set(["/", ...SHELL.files.map(({ path }) => path)]);

const install = async () => {
  const cache = await caches.open(CURRENT);
  await cache.addAll(
    SHELL.files.map(
      ({ path, integrity }) => new Request(new URL(path, self.location.origin), { integrity, cache: "no-cache" }),
    ),
  );
  // Cloudflare adds scripts to the page it serves, so a downloaded copy would never match its checksum.
  await cache.put("/", new Response(SHELL.page, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
};

const dropOldShells = async () => {
  const names = await caches.keys();
  // One of these may be the shell of a still newer version on its way in; the next activation cleans up.
  if (self.registration.installing !== null || self.registration.waiting !== null) return;
  await Promise.all(
    names.filter((name) => name.startsWith("shell-") && name !== CURRENT).map((name) => caches.delete(name)),
  );
};

const fromShell = async (path: string, request: Request) => {
  const cache = await caches.open(CURRENT);
  return (await cache.match(path)) ?? fetch(request);
};

const keep = async (cache: Cache, request: Request, response: Response) => {
  await cache.put(request, response);
  const kept = await cache.keys();
  await Promise.all(kept.slice(0, -POSTER_LIMIT).map((oldest) => cache.delete(oldest)));
};

const poster = async (event: FetchEvent) => {
  const cache = await caches.open(POSTERS);
  const kept = await cache.match(event.request);
  if (kept !== undefined) return kept;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(keep(cache, event.request, response.clone()));
  return response;
};

self.addEventListener("install", (event) => event.waitUntil(install()));

self.addEventListener("activate", (event) =>
  event.waitUntil(Promise.all([dropOldShells(), self.clients.claim()])),
);

self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET") return;
  if (origin !== self.location.origin) {
    // Without CORS a picture's size is hidden, and browsers count it as megabytes.
    if (request.destination === "image" && request.mode === "cors") event.respondWith(poster(event));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fromShell("/", request));
    return;
  }
  if (paths.has(pathname)) event.respondWith(fromShell(pathname, request));
});
