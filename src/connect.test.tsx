import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";
import { CLIENT_ID, field, submit } from "./test/owner";
import { fakeTrakt } from "./test/trakt";

const comeBack = () =>
  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));

const NEW_CLIENT_ID = CLIENT_ID.toUpperCase();

const connectButton = () => screen.findByRole("button", { name: "Connect" });
const spinButton = () => screen.findByRole("button", { name: "Spin" });

const leave = async () => {
  const { user, close, left } = launch("/");
  await submit(user, CLIENT_ID);
  await user.click(await connectButton());
  const url = await left();
  close();
  return url;
};

const signIn = async () => {
  const trakt = fakeTrakt();
  const { close } = launch(trakt.approve(await leave()));
  await spinButton();
  close();
  return trakt;
};

const outliveAccess = () => vi.setSystemTime(Date.now() + 8 * 24 * 60 * 60 * 1000);

test("Connect signs in on Trakt and returns to Start", async () => {
  const trakt = fakeTrakt();

  const url = await leave();
  expect(`${url.origin}${url.pathname}`).toBe("https://auth.trakt.tv/oauth/authorize");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: "https://roulette.example.org/callback",
    state: expect.any(String),
    code_challenge: expect.any(String),
    code_challenge_method: "S256",
  });

  launch(trakt.approve(url));
  expect(await spinButton()).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(window.location.href).toBe("https://roulette.example.org/");
});

test("the owner stays signed in after a restart", async () => {
  await signIn();

  launch("/");

  expect(await spinButton()).toBeVisible();
});

test("declining access shows that Trakt didn't connect", async () => {
  const trakt = fakeTrakt();

  launch(trakt.decline(await leave()));

  expect(await connectButton()).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Trakt didn’t connectConnect again.");
});

test("Check client ID opens Setup with the current ID and a way back", async () => {
  const trakt = fakeTrakt();
  const { user } = launch(trakt.decline(await leave()));

  await user.click(await screen.findByRole("button", { name: "Check client ID" }));
  expect(await field()).toHaveValue(CLIENT_ID);

  await user.click(screen.getByRole("button", { name: "Back to start" }));
  expect(await screen.findByText("Trakt didn’t connect")).toBeVisible();
});

test("a new client ID clears the refusal", async () => {
  const trakt = fakeTrakt();
  const { user } = launch(trakt.decline(await leave()));

  await user.click(await screen.findByRole("button", { name: "Check client ID" }));
  await submit(user, NEW_CLIENT_ID);

  expect(await screen.findByText("Connect your Trakt account")).toBeVisible();
});

test("a failed exchange shows that Trakt didn't connect", async () => {
  fakeTrakt();
  const url = await leave();

  launch(`/callback?code=forged&state=${url.searchParams.get("state")}`);

  expect(await screen.findByText("Trakt didn’t connect")).toBeVisible();
  expect(await connectButton()).toBeEnabled();
});

test("an answer to someone else's request is not accepted", async () => {
  const trakt = fakeTrakt();
  const url = await leave();
  url.searchParams.set("state", "someone-else");

  launch(trakt.approve(url));

  expect(await screen.findByText("Trakt didn’t connect")).toBeVisible();
});

test("coming back from Trakt without an answer shows that it didn't connect", async () => {
  fakeTrakt();
  await leave();

  launch("/");

  expect(await screen.findByText("Trakt didn’t connect")).toBeVisible();
});

test("the browser's back from Trakt's own error page shows that it didn't connect", async () => {
  fakeTrakt();
  const { user, left } = launch("/");
  await submit(user, CLIENT_ID);
  await user.click(await connectButton());
  await left();
  expect(screen.getByText("Connect your Trakt account")).toBeVisible();

  comeBack();

  expect(await screen.findByText("Trakt didn’t connect")).toBeVisible();
});

test("no connection while signing in is not a refusal, and trying again finishes it", async () => {
  const trakt = fakeTrakt();
  const answer = trakt.approve(await leave());
  trakt.fail("offline");

  const { user } = launch(answer);
  const again = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByRole("status")).toHaveTextContent("Check your connection.");
  expect(screen.queryByText("Trakt didn’t connect")).not.toBeInTheDocument();

  trakt.recover();
  await user.click(again);
  expect(await spinButton()).toBeVisible();
});

test("Connect without a connection stays on Start", async () => {
  fakeTrakt();
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const { user, left } = launch("/");
  await submit(user, CLIENT_ID);
  await user.click(await connectButton());
  const again = await screen.findByRole("button", { name: "Try again" });

  online.mockReturnValue(true);
  await user.click(again);
  expect((await left()).pathname).toBe("/oauth/authorize");
});

test("access that ran out is renewed without the owner noticing, time after time", async () => {
  const trakt = await signIn();

  outliveAccess();
  const { close } = launch("/");
  expect(await spinButton()).toBeVisible();
  close();

  outliveAccess();
  launch("/");
  expect(await spinButton()).toBeVisible();
  expect(trakt.renewals()).toBe(2);
});

test.each([401, 403] as const)("access that Trakt ended early with %i is renewed too", async (status) => {
  const trakt = await signIn();
  trakt.dropAccessToken(status);

  launch("/");

  expect(await spinButton()).toBeVisible();
});

test("when access cannot be renewed Start asks to connect again, also after a restart", async () => {
  const trakt = await signIn();
  trakt.endSession();
  outliveAccess();

  const { close } = launch("/");
  expect(await connectButton()).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Connect your Trakt account");

  close();
  launch("/");
  expect(await connectButton()).toBeVisible();
});

test.each(["offline", "overloaded"] as const)("a renewal that fails because Trakt is %s keeps the owner signed in", async (reason) => {
  const trakt = await signIn();
  outliveAccess();
  trakt.fail(reason);
  const { user } = launch("/");
  const again = await screen.findByRole("button", { name: "Try again" });

  trakt.recover();
  await user.click(again);

  expect(await spinButton()).toBeVisible();
});

test("two open tabs renew access once", async () => {
  const trakt = await signIn();
  outliveAccess();

  launch("/");
  launch("/");

  await waitFor(() => expect(screen.getAllByRole("button", { name: "Spin" })).toHaveLength(2));
  expect(trakt.renewals()).toBe(1);
});

test("a tab that is not connected does not sign the other one out", async () => {
  const trakt = fakeTrakt();
  const answer = trakt.approve(await leave());
  const idle = launch("/");
  const button = await connectButton();
  const connected = launch(answer);
  await spinButton();

  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await idle.user.click(button);
  await screen.findByRole("button", { name: "Try again" });
  idle.close();
  connected.close();
  launch("/");

  expect(await spinButton()).toBeVisible();
});

test("a page the browser kept from before the sign-in shows that the owner is signed in", async () => {
  await signIn();
  const signedIn = Object.entries(localStorage);
  localStorage.clear();
  const { user } = launch("/");
  await submit(user, CLIENT_ID);
  await connectButton();

  signedIn.forEach(([key, value]) => localStorage.setItem(key, value));
  comeBack();

  expect(await spinButton()).toBeVisible();
});

const renewInAnotherTab = async (trakt: ReturnType<typeof fakeTrakt>) => {
  outliveAccess();
  const release = trakt.holdRenewals();
  const { close } = launch("/");
  await vi.waitFor(() => expect(trakt.renewals()).toBe(1));
  close();
  return async () => {
    release();
    await vi.waitFor(async () => expect((await navigator.locks.query()).held).toHaveLength(0));
  };
};

test("a new client ID signs the owner out, even while another tab renews access", async () => {
  const trakt = await signIn();
  const finishRenewal = await renewInAnotherTab(trakt);
  const { user, close } = launch("/setup");
  await submit(user, NEW_CLIENT_ID);
  await connectButton();

  await finishRenewal();
  close();
  launch("/");

  expect(await connectButton()).toBeVisible();
});

test("a renewal refused in another tab does not undo a new sign-in", async () => {
  const trakt = await signIn();
  const finishRenewal = await renewInAnotherTab(trakt);
  const { user, close, left } = launch("/setup");
  await submit(user, NEW_CLIENT_ID);
  await user.click(await connectButton());
  const answer = trakt.approve(await left());
  close();
  const back = launch(answer);
  await spinButton();

  await finishRenewal();
  back.close();
  launch("/");

  expect(await spinButton()).toBeVisible();
});
