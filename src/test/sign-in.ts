import { screen } from "@testing-library/react";
import { launch } from "./launch";
import { CLIENT_ID, submit } from "./owner";
import { fakeTrakt } from "./trakt";

export const connectButton = () => screen.findByRole("button", { name: "Connect" });
export const spinButton = () => screen.findByRole("button", { name: /^Spin/ });

export const leave = async () => {
  const { user, close, left } = launch("/");
  await submit(user, CLIENT_ID);
  await user.click(await connectButton());
  const url = await left();
  close();
  return url;
};

export const signIn = async () => {
  const trakt = fakeTrakt();
  const { close } = launch(trakt.approve(await leave()));
  await spinButton();
  close();
  return trakt;
};
