import { createHash, randomUUID } from "node:crypto";
import { http, HttpResponse } from "msw";
import { match } from "ts-pattern";
import { server } from "./server";

const WEEK_SECONDS = 7 * 24 * 60 * 60;

type Session = { access: string; refresh: string; clientId: string; expiresAt: number };

type Body = Partial<Record<string, string>>;

const refuse = (description: string) =>
  HttpResponse.json({ error: "invalid_grant", error_description: description }, { status: 400 });

export const fakeTrakt = () => {
  const requests = new Map<string, URLSearchParams>();
  const spent = new Set<string>();
  let outage: "offline" | "overloaded" | null = null;
  let session: Session | null = null;
  let refusal = 401;
  let renewals = 0;
  let gate = Promise.resolve();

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
    http.all(/^https:\/\/(auth|api)\.trakt\.tv\//, () =>
      match(outage)
        .with("offline", () => HttpResponse.error())
        .with("overloaded", () => new HttpResponse(null, { status: 503 }))
        .with(null, () => undefined)
        .exhaustive(),
    ),
    http.post<never, Body>("https://auth.trakt.tv/oauth/token", async ({ request }) => {
      const { grant_type, ...body } = await request.json();
      return grant_type === "refresh_token" ? renew(body) : exchange(body);
    }),
    http.get("https://api.trakt.tv/sync/last_activities", ({ request }) => {
      const signedIn =
        session !== null &&
        session.expiresAt > Date.now() &&
        request.headers.get("authorization") === `Bearer ${session.access}` &&
        request.headers.get("trakt-api-key") === session.clientId &&
        request.headers.get("trakt-api-version") === "2";
      return signedIn
        ? HttpResponse.json({ all: "2026-12-27T12:00:00.000Z" })
        : new HttpResponse(null, { status: refusal });
    }),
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
    renewals: () => renewals,
    holdRenewals: () => {
      let release = () => {};
      gate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
    endSession: () => {
      session = null;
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
