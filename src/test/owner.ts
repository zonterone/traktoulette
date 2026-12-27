import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export const CLIENT_ID = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

export const field = () => screen.findByRole("textbox", { name: "Client ID" });

export const submit = async (user: UserEvent, clientId: string) => {
  await user.clear(await field());
  await user.paste(clientId);
  await user.click(screen.getByRole("button", { name: /^Save/ }));
};
