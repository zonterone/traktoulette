import { createHash, randomUUID } from "node:crypto";
import { http, HttpResponse } from "msw";
import { isMatching, match, P } from "ts-pattern";
import { server } from "./server";

const WEEK_SECONDS = 7 * 24 * 60 * 60;

type Session = { access: string; refresh: string; clientId: string; expiresAt: number };

type Body = Partial<Record<string, string>>;

const refuse = (description: string) =>
  HttpResponse.json({ error: "invalid_grant", error_description: description }, { status: 400 });

const MAX_LIMIT = 250;
const WRITE_GAP_MS = 1000;

type Write = "history" | "ratings" | "watchlist/remove";

const hasMovieId = isMatching({ movie: { ids: { trakt: P.number } } });
const isMovieBody = isMatching({ movies: [{ ids: { trakt: P.number } }] });
const isPlayBody = isMatching({ movies: [{ ids: { trakt: P.number }, watched_at: P.string.regex(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/) }] });

const isRatingBody = isMatching({
  movies: [{ ids: { trakt: P.number }, rating: P.number.int().between(1, 10) }],
});

export const USERNAME = "paper-owner";

export const entry = (id: number, movie: Record<string, unknown> = {}) => ({
  rank: id,
  id: 100_000 + id,
  listed_at: "2026-01-15T20:00:00.000Z",
  notes: null,
  type: "movie",
  movie: {
    title: `Movie ${id}`,
    year: 2020,
    ids: { trakt: id, slug: `movie-${id}-2020`, imdb: `tt${id}`, tmdb: id },
    overview: "A letter arrives forty years late.",
    released: "2020-05-01",
    runtime: 104,
    rating: 7.218434949591935,
    votes: 1200,
    trailer: `https://youtube.com/watch?v=${id}`,
    genres: ["drama", "science-fiction"],
    images: { poster: [`media.trakt.tv/movies/${id}/thumb/poster.webp`] },
    ...movie,
  },
});

type Imdb = { rating: number | null; votes: number | null; link: string | null } | null;

export const fakeTrakt = () => {
  const requests = new Map<string, URLSearchParams>();
  const spent = new Set<string>();
  let outage: "offline" | "overloaded" | null = null;
  let session: Session | null = null;
  let refusal = 401;
  let renewals = 0;
  let gate = Promise.resolve();
  let watchlist: unknown[] = [entry(1)];
  let countsPages = true;
  let watchlistGate = Promise.resolve();
  let watchlistReads = 0;
  let endsAfterPage = false;
  let failures = 0;
  let isAccountDown = false;
  let username = USERNAME;
  let imdb: Imdb = { rating: 7, votes: 49905, link: "https://www.imdb.com/title/tt1" };
  let ratingsGate = Promise.resolve();
  let ratingsFail = false;
  const ratingsReads: number[] = [];
  const writes: { path: Write; body: unknown }[] = [];
  const plays: { id: number; watchedAt: string }[] = [];
  const attempts: Write[] = [];
  const historyReads: number[] = [];
  const broken = new Set<Write>();
  const mute = new Set<Write>();
  const brokenMovies = new Set<number>();
  let restUntilMs = 0;
  let restSeconds = 0;
  const unknownMovies = new Set<number>();
  let writeGate = Promise.resolve();
  let answerGate = Promise.resolve();
  let isWriting = false;
  let lastWriteEndMs = -Infinity;

  const isSignedIn = (request: Request) =>
    session !== null &&
    session.expiresAt > Date.now() &&
    request.headers.get("authorization") === `Bearer ${session.access}` &&
    request.headers.get("trakt-api-key") === session.clientId &&
    request.headers.get("trakt-api-version") === "2";

  const page = (query: URLSearchParams) => {
    const limit = Number(query.get("limit"));
    if (limit < 1 || limit > MAX_LIMIT) return new HttpResponse("no explicit limit", { status: 422 });
    if (query.get("extended") !== "full") return new HttpResponse("no full details", { status: 422 });
    const number = Number(query.get("page"));
    return HttpResponse.json(watchlist.slice((number - 1) * limit, number * limit), {
      headers: countsPages
        ? {
            "X-Pagination-Page": String(number),
            "X-Pagination-Limit": String(limit),
            "X-Pagination-Page-Count": String(Math.ceil(watchlist.length / limit)),
            "X-Pagination-Item-Count": String(watchlist.length),
          }
        : {},
    });
  };

  const write = async (request: Request, path: Write, answer: (body: unknown) => Response) => {
    if (request.headers.get("content-type") !== "application/json") return new HttpResponse(null, { status: 412 });
    if (!isSignedIn(request)) return new HttpResponse(null, { status: refusal });
    attempts.push(path);
    if (Date.now() < restUntilMs) {
      return new HttpResponse(null, { status: 429, headers: { "Retry-After": String(restSeconds) } });
    }
    if (isWriting || Date.now() - lastWriteEndMs < WRITE_GAP_MS) return new HttpResponse(null, { status: 429 });
    isWriting = true;
    const body: unknown = await request.json();
    await writeGate;
    isWriting = false;
    lastWriteEndMs = Date.now();
    const isBroken = broken.has(path) || (isMovieBody(body) && brokenMovies.has(body.movies[0].ids.trakt));
    if (isBroken) return new HttpResponse(null, { status: 503 });
    writes.push({ path, body });
    const response = answer(body);
    await answerGate;
    return mute.has(path) ? HttpResponse.error() : response;
  };

  const recordPlay = (body: unknown) => {
    if (!isPlayBody(body)) return new HttpResponse("not a play", { status: 422 });
    const [{ ids, watched_at }] = body.movies;
    const isKnown = !unknownMovies.has(ids.trakt);
    if (isKnown) plays.push({ id: ids.trakt, watchedAt: watched_at });
    return HttpResponse.json(
      {
        added: { movies: isKnown ? 1 : 0, episodes: 0 },
        not_found: { movies: isKnown ? [] : body.movies, shows: [], seasons: [], episodes: [] },
      },
      { status: 201 },
    );
  };

  const rate = (body: unknown) => {
    if (!isRatingBody(body)) return new HttpResponse("not a rating", { status: 422 });
    const [{ ids }] = body.movies;
    const isKnown = !unknownMovies.has(ids.trakt);
    return HttpResponse.json(
      {
        added: { movies: isKnown ? 1 : 0, shows: 0, seasons: 0, episodes: 0 },
        not_found: { movies: isKnown ? [] : body.movies, shows: [], seasons: [], episodes: [] },
      },
      { status: 201 },
    );
  };

  const unlist = (body: unknown) => {
    if (!isMovieBody(body)) return new HttpResponse("not a movie", { status: 422 });
    const [{ ids }] = body.movies;
    const before = watchlist.length;
    watchlist = watchlist.filter((listed) => !(hasMovieId(listed) && listed.movie.ids.trakt === ids.trakt));
    return HttpResponse.json({ deleted: { movies: before - watchlist.length }, not_found: { movies: [] } });
  };

  const issue = (clientId: string) => {
    session = {
      access: randomUUID(),
      refresh: randomUUID(),
      clientId,
      expiresAt: Date.now() + WEEK_SECONDS * 1000,
    };
    return HttpResponse.json({
      access_token: session.access,
      token_type: "bearer",
      expires_in: WEEK_SECONDS,
      refresh_token: session.refresh,
      scope: "public offline_access",
      created_at: Math.floor(Date.now() / 1000),
    });
  };

  const exchange = ({ code, code_verifier, client_id, redirect_uri, ...rest }: Body) => {
    if (code === undefined || code_verifier === undefined || client_id === undefined) {
      return refuse("missing field");
    }
    const asked = requests.get(code);
    requests.delete(code);
    if (asked === undefined) return refuse("invalid code");
    if (createHash("sha256").update(code_verifier).digest("base64url") !== asked.get("code_challenge")) {
      return refuse("invalid code verifier");
    }
    if (client_id !== asked.get("client_id")) return refuse("invalid client");
    if (redirect_uri !== asked.get("redirect_uri")) return refuse("invalid redirect");
    if ("client_secret" in rest) return refuse("unexpected secret");
    return issue(client_id);
  };

  const renew = async ({ refresh_token, client_id }: Body) => {
    renewals += 1;
    await gate;
    if (refresh_token === undefined) return refuse("missing field");
    if (spent.has(refresh_token)) session = null;
    if (session === null || session.refresh !== refresh_token || session.clientId !== client_id) {
      return refuse("session not found");
    }
    spent.add(refresh_token);
    return issue(client_id);
  };

  server.use(
    http.all(/^https:\/\/(auth|api)\.trakt\.tv\//, () => {
      if (outage !== null) failures += 1;
      return match(outage)
        .with("offline", () => HttpResponse.error())
        .with("overloaded", () => new HttpResponse(null, { status: 503 }))
        .with(null, () => undefined)
        .exhaustive();
    }),
    http.post<never, Body>("https://auth.trakt.tv/oauth/token", async ({ request }) => {
      const { grant_type, ...body } = await request.json();
      return grant_type === "refresh_token" ? renew(body) : exchange(body);
    }),
    http.get("https://api.trakt.tv/sync/watchlist/movies/:sort/:how", async ({ request }) => {
      watchlistReads += 1;
      await watchlistGate;
      if (!isSignedIn(request)) return new HttpResponse(null, { status: refusal });
      if (endsAfterPage) session = null;
      return page(new URL(request.url).searchParams);
    }),
    http.get("https://api.trakt.tv/users/settings", ({ request }) => {
      if (!isSignedIn(request)) return new HttpResponse(null, { status: refusal });
      if (isAccountDown) {
        failures += 1;
        return new HttpResponse(null, { status: 500 });
      }
      return HttpResponse.json({ user: { username, name: "Some Name", ids: { slug: username } } });
    }),
    http.get<{ id: string }>("https://api.trakt.tv/movies/:id/ratings", async ({ request, params }) => {
      ratingsReads.push(Number(params.id));
      const answer = imdb;
      await ratingsGate;
      if (!isSignedIn(request)) return new HttpResponse(null, { status: refusal });
      if (ratingsFail) return new HttpResponse(null, { status: 500 });
      const trakt = { rating: 7.2, votes: 1200, distribution: {} };
      if (new URL(request.url).searchParams.get("extended") !== "all") return HttpResponse.json(trakt);
      return HttpResponse.json({ trakt, imdb: answer, tmdb: null, metascore: null, rotten_tomatoes: null });
    }),
    http.post("https://api.trakt.tv/sync/history", ({ request }) => write(request, "history", recordPlay)),
    http.get<{ id: string }>("https://api.trakt.tv/sync/history/movies/:id", ({ request, params }) => {
      if (!isSignedIn(request)) return new HttpResponse(null, { status: refusal });
      const id = Number(params.id);
      historyReads.push(id);
      return HttpResponse.json(
        plays
          .filter((play) => play.id === id)
          .map(({ watchedAt }, index) => ({
            id: index + 1,
            watched_at: `${watchedAt.slice(0, 16)}:00.000Z`,
            action: "watch",
            type: "movie",
            movie: { title: `Movie ${id}`, year: 2020, ids: { trakt: id } },
          }))
          .reverse(),
      );
    }),
    http.post("https://api.trakt.tv/sync/ratings", ({ request }) => write(request, "ratings", rate)),
    http.post("https://api.trakt.tv/sync/watchlist/remove", ({ request }) =>
      write(request, "watchlist/remove", unlist),
    ),
  );

  const answer = (url: URL, params: Record<string, string>) => {
    const target = url.searchParams.get("redirect_uri");
    const state = url.searchParams.get("state");
    if (target === null || state === null) throw new Error(`not a sign-in request: ${url}`);
    const back = new URL(target);
    back.search = new URLSearchParams({ ...params, state }).toString();
    return `${back.pathname}${back.search}`;
  };

  return {
    fail: (reason: "offline" | "overloaded") => {
      outage = reason;
    },
    recover: () => {
      outage = null;
    },
    failures: () => failures,
    renameAccount: (name: string) => {
      username = name;
    },
    failAccount: () => {
      isAccountDown = true;
    },
    renewals: () => renewals,
    holdRenewals: () => {
      let release = () => {};
      gate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    fillWatchlist: (entries: unknown[]) => {
      watchlist = entries;
    },
    leaveOutPageCount: () => {
      countsPages = false;
    },
    watchlistReads: () => watchlistReads,
    holdWatchlist: () => {
      let release = () => {};
      watchlistGate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    rateOnImdb: (rating: Imdb) => {
      imdb = rating;
    },
    ratingsReads: () => ratingsReads,
    holdRatings: () => {
      let release = () => {};
      ratingsGate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    failRatings: () => {
      ratingsFail = true;
    },
    writes: () => writes,
    plays: () => plays,
    breakWrite: (path: Write) => {
      broken.add(path);
    },
    breakMovie: (id: number) => {
      brokenMovies.add(id);
    },
    loseAnswer: (path: Write) => {
      mute.add(path);
    },
    mend: () => {
      broken.clear();
      mute.clear();
    },
    limitWrites: (seconds: number) => {
      restSeconds = seconds;
      restUntilMs = Date.now() + seconds * 1000;
    },
    attempts: () => attempts,
    historyReads: () => historyReads,
    forgetMovie: (id: number) => {
      unknownMovies.add(id);
    },
    holdWrites: () => {
      let release = () => {};
      writeGate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    holdAnswers: () => {
      let release = () => {};
      answerGate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    endSession: () => {
      session = null;
    },
    endSessionAfterPage: () => {
      endsAfterPage = true;
    },
    dropAccessToken: (status: 401 | 403) => {
      refusal = status;
      if (session !== null) session.access = randomUUID();
    },
    approve: (url: URL) => {
      const code = randomUUID();
      requests.set(code, url.searchParams);
      return answer(url, { code });
    },
    decline: (url: URL) =>
      answer(url, { error: "access_denied", error_description: "User denied access" }),
  };
};

export type FakeTrakt = ReturnType<typeof fakeTrakt>;
