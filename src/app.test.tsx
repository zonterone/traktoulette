import { act, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { launch } from "./test/launch";

const CLIENT_ID = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const field = () => screen.findByRole("textbox", { name: "Client ID" });

const submit = async (user: UserEvent, clientId: string) => {
  await user.click(await field());
  await user.paste(clientId);
  await user.click(screen.getByRole("button", { name: "Save" }));
};

const start = () => screen.findByRole("button", { name: "Connect" });

test.each(["/", "/settings", "/no/such/page"])("first launch at %s opens Setup", async (path) => {
  launch(path);

  expect(await screen.findByRole("heading", { name: "Your Trakt app" })).toBeVisible();
});

test("a saved client ID leads to Start, also after a restart", async () => {
  const { user, close } = launch("/");
  await submit(user, `  ${CLIENT_ID} `);
  expect(await start()).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Connect your Trakt account");

  close();
  launch("/");

  expect(await start()).toBeVisible();
});

test("Save is off while the field holds nothing but spaces", async () => {
  const { user } = launch("/");
  const input = await field();
  const save = screen.getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();

  await user.type(input, "  ");
  expect(save).toBeDisabled();

  await user.type(input, "0");
  expect(save).toBeEnabled();
});

test.each([
  ["a link", "https://developer.trakt.tv/apps"],
  ["a space inside", "0123456789abcdef 0123456789abcdef"],
  ["symbols", "0123456789abcdef!?"],
])("a client ID with %s is rejected", async (_, value) => {
  const { user, close } = launch("/");
  await submit(user, value);
  const input = await field();
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription(
    "This is not a client ID. Copy it again from your Trakt app.",
  );
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

  await user.type(input, "0");
  expect(input).toBeValid();

  close();
  launch("/");
  expect(await field()).toBeVisible();
});

test("Setup shows the addresses of this instance and copies them", async () => {
  const { user } = launch("/");
  expect(await screen.findByText("https://roulette.example.org/callback")).toBeVisible();
  expect(screen.getByText("https://roulette.example.org")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Copy Redirect URI" }));
  expect(await screen.findByRole("button", { name: "Copied Redirect URI" })).toBeVisible();
  expect(await navigator.clipboard.readText()).toBe("https://roulette.example.org/callback");

  await user.click(screen.getByRole("button", { name: "Copy Allowed origin" }));
  expect(await screen.findByRole("button", { name: "Copied Allowed origin" })).toBeVisible();
  expect(await navigator.clipboard.readText()).toBe("https://roulette.example.org");
});

test("Copied turns back into Copy after 2 seconds", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { user } = launch("/");
  await user.click(await screen.findByRole("button", { name: "Copy Redirect URI" }));
  await screen.findByRole("button", { name: "Copied Redirect URI" });

  act(() => vi.advanceTimersByTime(1500));
  expect(screen.getByRole("button", { name: "Copied Redirect URI" })).toBeVisible();

  act(() => vi.advanceTimersByTime(600));
  expect(screen.getByRole("button", { name: "Copy Redirect URI" })).toBeVisible();
});

test("a refused copy does not claim success", async () => {
  const { user } = launch("/");
  const copy = await screen.findByRole("button", { name: "Copy Redirect URI" });
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  await user.click(copy);

  await waitFor(() => expect(log).toHaveBeenCalled());
  expect(copy).toHaveAccessibleName("Copy Redirect URI");
});

test("with a saved client ID an unknown address opens Start", async () => {
  const { user, close } = launch("/");
  await submit(user, CLIENT_ID);
  await start();

  close();
  launch("/no/such/page");

  expect(await start()).toBeVisible();
});

test("the phone's back moves between Setup, Start and Settings", async () => {
  const { user } = launch("/");
  await submit(user, CLIENT_ID);
  await start();
  await user.click(screen.getByRole("button", { name: "Settings" }));
  expect(await screen.findByRole("heading", { name: "Settings" })).toBeVisible();

  window.history.back();
  expect(await start()).toBeVisible();

  window.history.back();
  expect(await screen.findByRole("heading", { name: "Your Trakt app" })).toBeVisible();
});

test("the back button on screen returns to Start", async () => {
  const { user } = launch("/");
  await submit(user, CLIENT_ID);
  await start();

  await user.click(screen.getByRole("button", { name: "Settings" }));
  await user.click(await screen.findByRole("button", { name: "Back to start" }));

  expect(await start()).toBeVisible();
});

test("Setup opened again holds the saved client ID and a way back", async () => {
  const { user, close } = launch("/");
  await submit(user, CLIENT_ID);
  await start();

  close();
  const again = launch("/setup");

  expect(await field()).toHaveValue(CLIENT_ID);
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

  await again.user.click(screen.getByRole("button", { name: "Back to start" }));
  expect(await start()).toBeVisible();
});
