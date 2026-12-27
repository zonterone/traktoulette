import {
  err,
  errAsync,
  fromAsyncThrowable,
  fromPromise,
  fromThrowable,
  ok,
  okAsync,
  type Result,
  type ResultAsync,
} from "neverthrow";
import { isMatching, P } from "ts-pattern";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";

const AUTH = "https://auth.trakt.tv/oauth";
const API = "https://api.trakt.tv";
const ATTEMPT = "traktoulette-sign-in";
const SESSION = "traktoulette-session";

export const REDIRECT_URI = `${window.location.origin}/callback`;

type Failure = "offline" | "refused" | "failed";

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

const send = (url: string, init: RequestInit, refusals: number[]): ResultAsync<unknown, Failure> =>
  fromAsyncThrowable(fetch, () => "offline" as const)(url, init).andThen((response) => {
    if (refusals.includes(response.status)) return err("refused" as const);
    if (!response.ok) return err("failed" as const);
    return fromPromise(response.json(), () => "failed" as const);
  });

const grant = (clientId: string, body: Record<string, string>): ResultAsync<Session, Failure> =>
  send(
    `${AUTH}/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, redirect_uri: REDIRECT_URI, ...body }),
    },
    [400, 401],
  ).andThen((answer) =>
    isGrant(answer)
      ? ok({
          clientId,
          accessToken: answer.access_token,
          refreshToken: answer.refresh_token,
          expiresAt: Date.now() + answer.expires_in * 1000,
        })
      : err("failed" as const),
  );

const get = (path: string, { clientId, accessToken }: Session) =>
  send(
    `${API}${path}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "trakt-api-key": clientId,
        "trakt-api-version": "2",
      },
    },
    [401, 403],
  );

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
          failure === "offline"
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

  const retry = (path: string, refused: Session) =>
    renew(refused).andThen((renewed) =>
      get(path, renewed).orTee((failure) => {
        if (failure === "refused") replace(renewed, null);
      }),
    );

  const read = (path: string): ResultAsync<unknown, Failure> => {
    const { session } = access.getState();
    if (session === null) return errAsync("refused");
    return (session.expiresAt > Date.now() ? okAsync(session) : renew(session))
      .andThen((current) =>
        get(path, current).orElse((failure) => (failure === "refused" ? retry(path, current) : err(failure))),
      )
      .orTee((failure) => {
        if (failure === "refused") signIn.setState({ status: "idle" });
      });
  };

  const activities = () => read("/sync/last_activities");

  const forget = () => {
    sessionStorage.removeItem(ATTEMPT);
    access.setState({ session: null });
    signIn.setState({ status: "idle" });
  };

  return { access, signIn, connect, resume, finish, forget, activities };
};

export type Trakt = ReturnType<typeof createTrakt>;
