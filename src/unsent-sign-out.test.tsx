import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { button, openCard, pass, saved, SECOND, sent, sentPaths, WATCH, watch } from "./test/card";
import { CLIENT_ID, field } from "./test/owner";
import { connectButton, signInFromAnotherTab } from "./test/sign-in";

const MINUTE = 60 * SECOND;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const openSettings = async (user: UserEvent) => {
  await user.click(button("Back to start"));
  await user.click(await screen.findByRole("button", { name: "Settings" }));
  await screen.findByText("Trakt account");
};

const leaveUnsent = async () => {
  const app = await openCard();
  app.trakt.fail("offline");
  await watch(app.user);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  return app;
};

test.each([
  ["Cancel", () => button("Cancel")],
  ["a tap outside", () => screen.getByRole("heading", { name: "Settings" })],
])("Sign out with unsent choices asks first, and %s keeps them", async (_, target) => {
  const { trakt, user } = await leaveUnsent();
  await openSettings(user);

  await user.click(button("Sign out"));
  const question = screen.getByRole("dialog", { name: "Sign out?" });
  expect(question).toHaveTextContent("Ratings not sent yet will be lost.");
  await user.click(target());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Trakt account")).toBeVisible();

  trakt.recover();
  await pass(MINUTE);
  await vi.waitFor(() => expect(sentPaths(trakt)).toEqual(WATCH));
});

test("confirming Sign out drops the unsent choices for good", async () => {
  const app = await leaveUnsent();
  await openSettings(app.user);
  await app.user.click(button("Sign out"));
  await app.user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sign out" }));
  await connectButton();

  app.trakt.recover();
  await signInFromAnotherTab(app.trakt, app);
  await pass(MINUTE);

  expect(app.trakt.attempts()).toEqual([]);
});

test("Sign out does not ask when everything is sent", async () => {
  const { user } = await openCard();
  await watch(user);
  await pass(8 * SECOND);
  await sent("Watched");
  await openSettings(user);

  await user.click(button("Sign out"));

  expect(await connectButton()).toBeVisible();
});

const changeClientId = async (user: UserEvent) => {
  await user.click(button(`Client ID ${CLIENT_ID}`));
  await user.type(await field(), "0");
};

test("changing the client ID drops the unsent choices", async () => {
  const { trakt, user } = await leaveUnsent();
  await openSettings(user);
  await changeClientId(user);
  await user.click(button("Save and sign out"));
  await connectButton();

  trakt.recover();
  await pass(MINUTE);

  expect(localStorage.getItem("traktoulette-unsent")).not.toContain("movieId");
  expect(trakt.attempts()).toEqual([]);
});

test("after Trakt access has ended, changing the client ID still warns about unsent choices", async () => {
  const { trakt, user } = await openCard();
  trakt.endSession();
  await watch(user);
  await pass(8 * SECOND);
  await vi.waitFor(() => expect(saved()).toBeVisible());
  await user.click(button("Back to start"));
  await user.click(await screen.findByRole("button", { name: "Settings" }));
  await screen.findByRole("heading", { name: "Settings" });

  await changeClientId(user);

  expect(await field()).toHaveAccessibleDescription("Ratings not sent yet will be lost.");
  expect(button("Save")).toBeEnabled();
});
