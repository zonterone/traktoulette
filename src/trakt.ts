import {
  err,
  errAsync,
  fromAsyncThrowable,
  fromPromise,
  fromSafePromise,
  fromThrowable,
  ok,
  okAsync,
  type Result,
  type ResultAsync,
} from "neverthrow";
import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Movie } from "./movie";
import { parseEntry, parseImdbRating } from "./trakt-movie";

const AUTH = "https://auth.trakt.tv/oauth";
const API = "https://api.trakt.tv";
const ATTEMPT = "traktoulette-sign-in";
export const SESSION = "traktoulette-session";
const PAGE_LIMIT = 250;
const WRITE_GAP_MS = 1100;
const DEFAULT_REST_MS = 60_000;

export const REDIRECT_URI = `${window.location.origin}/callback`;

type Failure = "unreachable" | "refused" | "rejected" | "failed";

const sessionPattern = {
  clientId: P.string,
  accessToken: P.string,
  refreshToken: P.string,
  expiresAt: P.number,
} as const;
type Session = P.infer<typeof sessionPattern>;
type Access = { session: Session | null };
const isSignedIn = isMatching({ session: sessionPattern });

const attemptPattern = { clientId: P.string, state: P.string, verifier: P.string } as const;
type Attempt = P.infer<typeof attemptPattern>;
const isAttempt = isMatching(attemptPattern);

const isGrant = isMatching({ access_token: P.string, refresh_token: P.string, expires_in: P.number });

const isAccount = isMatching({ user: { username: P.string } });

type SignIn =
  | { status: "idle" }
  | { status: "connecting" }
  | { status: "refused" }
  | { status: "offline"; retry: () => void };

const parse = fromThrowable((text: string): unknown => JSON.parse(text), (error) => error);

const challenge = async (verifier: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
};

const leave = fromAsyncThrowable(
  async (clientId: string) => {
    const state = crypto.randomUUID();
    const verifier = crypto.randomUUID() + crypto.randomUUID();
    const query = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: REDIRECT_URI,
      state,
      code_challenge: await challenge(verifier),
      code_challenge_method: "S256",
    });
    sessionStorage.setItem(ATTEMPT, JSON.stringify({ clientId, state, verifier }));
    window.location.assign(`${AUTH}/authorize?${query}`);
  },
  (error) => error,
);

const restMs = (response: Response) => Number(response.headers.get("Retry-After")) * 1000 || DEFAULT_REST_MS;

const send = (
  url: string,
  init: RequestInit,
  refusals: number[],
  onLimit = (_restMs: number) => {},
): ResultAsync<Response, Failure> =>
  fromAsyncThrowable(fetch, () => "unreachable" as const)(url, init).andThen((response) => {
    if (refusals.includes(response.status)) return err("refused" as const);
    if (response.status === 429) {
      onLimit(restMs(response));
      return err("failed" as const);
    }
    if (response.status >= 400 && response.status < 500) return err("rejected" as const);
    if (!response.ok) return err("failed" as const);
    return ok(response);
  });

const json = (response: Response): ResultAsync<unknown, Failure> =>
  fromPromise(response.json(), () => "failed" as const);

const grant = (clientId: string, body: Record<string, string>): ResultAsync<Session, Failure> =>
  send(
    `${AUTH}/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, redirect_uri: REDIRECT_URI, ...body }),
    },
    [400, 401],
  ).andThen(json).andThen((answer) =>
    isGrant(answer)
      ? ok({
          clientId,
          accessToken: answer.access_token,
          refreshToken: answer.refresh_token,
          expiresAt: Date.now() + answer.expires_in * 1000,
        })
      : err("failed" as const),
  );

const call = (
  path: string,
  { clientId, accessToken }: Session,
  onLimit: (restMs: number) => void,
  body?: object,
) =>
  send(
    `${API}${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      cache: "no-store",
      body: JSON.stringify(body),
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        Authorization: `Bearer ${accessToken}`,
        "trakt-api-key": clientId,
        "trakt-api-version": "2",
      },
    },
    [401, 403],
    onLimit,
  );

const lacksMovie = isMatching({ not_found: { movies: [P._, ...P.array()] } });

const isPlay = isMatching({ watched_at: P.string });

// Trakt cuts the time of a play down to the minute.
const minute = (time: string) => Math.floor(Date.parse(time) / 60_000);

const unanswered = () => sessionStorage.getItem(ATTEMPT) !== null;

const takeAttempt = () => {
  const stored = sessionStorage.getItem(ATTEMPT);
  sessionStorage.removeItem(ATTEMPT);
  if (stored === null) return null;
  const attempt = parse(stored).unwrapOr(null);
  return isAttempt(attempt) ? attempt : null;
};

export const createTrakt = () => {
  // Apart from the sign-in status: each change here is written to storage, over another tab's renewal.
  const access = createStore<Access>()(
    persist((): Access => ({ session: null }), {
      name: SESSION,
      merge: (stored) => (isSignedIn(stored) ? stored : { session: null }),
    }),
  );
  const signIn = createStore<SignIn>()(() => ({ status: unanswered() ? "refused" : "idle" }));

  let restsUntilMs = 0;
  const rest = (forMs: number) => {
    restsUntilMs = Date.now() + forMs;
  };

  const reload = () => {
    void access.persist.rehydrate();
    return access.getState().session;
  };

  // Another tab may have signed in or out while the request for `next` was on its way.
  const replace = (current: Session, next: Session | null) => {
    if (reload()?.accessToken === current.accessToken) access.setState({ session: next });
    return access.getState().session;
  };

  const connect = (clientId: string) => {
    if (!navigator.onLine) {
      signIn.setState({ status: "offline", retry: () => connect(clientId) });
      return;
    }
    void leave(clientId).orTee((error) => {
      console.error(error);
      signIn.setState({ status: "refused" });
    });
  };

  const resume = () => {
    reload();
    if (unanswered()) signIn.setState({ status: "refused" });
  };

  const exchange = (code: string, attempt: Attempt) => {
    signIn.setState({ status: "connecting" });
    void grant(attempt.clientId, {
      grant_type: "authorization_code",
      code,
      code_verifier: attempt.verifier,
    }).match(
      (session) => {
        access.setState({ session });
        signIn.setState({ status: "idle" });
      },
      (failure) =>
        signIn.setState(
          failure === "unreachable"
            ? { status: "offline", retry: () => exchange(code, attempt) }
            : { status: "refused" },
        ),
    );
  };

  const finish = (answer: URLSearchParams) => {
    const attempt = takeAttempt();
    const code = answer.get("code");
    if (attempt === null || attempt.state !== answer.get("state") || code === null) {
      signIn.setState({ status: "refused" });
      return;
    }
    exchange(code, attempt);
  };

  const renew = (stale: Session): ResultAsync<Session, Failure> =>
    fromAsyncThrowable(
      () =>
        navigator.locks.request(SESSION, async (): Promise<Result<Session, Failure>> => {
          const current = reload();
          if (current === null) return err("refused");
          if (current.accessToken !== stale.accessToken) return ok(current);
          return grant(current.clientId, {
            grant_type: "refresh_token",
            refresh_token: current.refreshToken,
          })
            .orElse((failure) => (failure === "refused" ? ok(null) : err(failure)))
            .andThen((renewed) => {
              const latest = replace(current, renewed);
              return latest === null ? err("refused" as const) : ok(latest);
            });
        }),
      () => "failed" as const,
    )().andThen((result) => result);

  const retry = (path: string, refused: Session, body?: object) =>
    renew(refused).andThen((renewed) =>
      call(path, renewed, rest, body).orTee((failure) => {
        if (failure === "refused") replace(renewed, null);
      }),
    );

  const request = (path: string, body?: object): ResultAsync<Response, Failure> => {
    const { session } = access.getState();
    if (session === null) return errAsync("refused");
    return (session.expiresAt > Date.now() ? okAsync(session) : renew(session))
      .andThen((current) =>
        call(path, current, rest, body).orElse((failure) =>
          failure === "refused" ? retry(path, current, body) : err(failure),
        ),
      )
      .orTee((failure) => {
        if (failure === "refused") signIn.setState({ status: "idle" });
      });
  };

  const entries = (page: number): ResultAsync<unknown[], Failure> =>
    request(`/sync/watchlist/movies/added/asc?extended=full&page=${page}&limit=${PAGE_LIMIT}`).andThen((response) =>
      json(response).andThen((body) => {
        if (!Array.isArray(body)) return err("failed" as const);
        const loaded: unknown[] = body;
        const pages = response.headers.get("X-Pagination-Page-Count");
        const isLast = pages === null ? loaded.length === 0 : page >= Number(pages);
        return isLast ? ok(loaded) : entries(page + 1).map((rest) => [...loaded, ...rest]);
      }),
    );

  const watchlist = (): ResultAsync<Movie[], Failure> =>
    entries(1).map((loaded) => {
      const movies = loaded.map(parseEntry).filter((movie) => movie !== null);
      return [...new Map(movies.map((movie) => [movie.id, movie])).values()];
    });

  const username = (): ResultAsync<string, Failure> =>
    request("/users/settings")
      .andThen(json)
      .andThen((body) => (isAccount(body) ? ok(body.user.username) : err("failed" as const)));

  const imdbRating = (id: number): ResultAsync<number | null, Failure> =>
    request(`/movies/${id}/ratings?extended=all`).andThen(json).map(parseImdbRating);

  let turn: PromiseLike<void> = Promise.resolve();

  const write = (path: string, body: object) => {
    if (Date.now() < restsUntilMs) return errAsync("failed" as const);
    const answer = fromSafePromise(turn).andThen(() => request(path, body));
    turn = answer.then(() => new Promise((resolve) => setTimeout(resolve, WRITE_GAP_MS)));
    return answer;
  };

  const rested = () => turn;

  const add = (path: string, movie: object): ResultAsync<void, Failure> =>
    write(path, { movies: [movie] })
      .andThen(json)
      .andThen((answer) => (lacksMovie(answer) ? err("rejected" as const) : ok()));

  const addToHistory = (movieId: number, watchedAt: string) =>
    add("/sync/history", { ids: { trakt: movieId }, watched_at: watchedAt });

  const hasPlay = (movieId: number, watchedAt: string): ResultAsync<boolean, Failure> =>
    Date.now() < restsUntilMs
      ? errAsync("failed")
      : request(`/sync/history/movies/${movieId}?page=1&limit=${PAGE_LIMIT}`)
          .andThen(json)
          .andThen((plays) =>
            Array.isArray(plays)
              ? ok(plays.some((play) => isPlay(play) && minute(play.watched_at) === minute(watchedAt)))
              : err("failed" as const),
          );

  const rate = (movieId: number, score: number) => add("/sync/ratings", { ids: { trakt: movieId }, rating: score });

  const removeFromWatchlist = (movieId: number): ResultAsync<void, Failure> =>
    write("/sync/watchlist/remove", { movies: [{ ids: { trakt: movieId } }] }).map(() => undefined);

  const forget = () => {
    sessionStorage.removeItem(ATTEMPT);
    access.setState({ session: null });
    signIn.setState({ status: "idle" });
  };

  return {
    access,
    signIn,
    connect,
    resume,
    finish,
    forget,
    watchlist,
    username,
    imdbRating,
    addToHistory,
    hasPlay,
    rate,
    removeFromWatchlist,
    rested,
  };
};

export type Trakt = ReturnType<typeof createTrakt>;
