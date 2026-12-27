import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { type SubmitEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { match } from "ts-pattern";
import { REDIRECT_URI } from "../trakt";
import { BackButton } from "../ui/back-button";
import { CopyValue } from "../ui/copy-value";
import { SpinButton } from "../ui/spin-button";
import { TextField } from "../ui/text-field";
import { useSignOut } from "../use-sign-out";

const CLIENT_ID = /^[0-9A-Za-z_-]{16,}$/;

const scrollToEnd = (box: HTMLElement | null) => {
  if (box !== null) box.scrollTop = box.scrollHeight;
};

export const Setup = () => {
  const { device, trakt, recorder } = useRouteContext({ from: "__root__" });
  const navigate = useNavigate();
  const signOut = useSignOut();
  // Read once: live values would flip the header and Save while the saved ID leads to Start.
  const [stored] = useState(() => device.getState().clientId);
  const [isSignedIn] = useState(() => trakt.access.getState().session !== null);
  const [hasUnsent] = useState(() => recorder.unsent.getState().choices.length > 0);
  const [value, setValue] = useState(stored === null ? "" : stored);
  const [rejected, setRejected] = useState(false);
  const steps = useRef<HTMLDivElement>(null);
  const clientId = value.trim();
  const isChanged = clientId !== "" && clientId !== stored && !rejected;
  const signsOut = isSignedIn && isChanged;

  const reveal = () => scrollToEnd(steps.current);

  useLayoutEffect(() => {
    if (stored !== null) scrollToEnd(steps.current);
  }, [stored]);

  const edit = (next: string) => {
    flushSync(() => {
      setValue(next);
      setRejected(false);
    });
    reveal();
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    if (!CLIENT_ID.test(clientId)) {
      flushSync(() => setRejected(true));
      reveal();
      return;
    }
    device.getState().saveClientId(clientId);
    signOut();
    void navigate({ to: "/" });
  };

  return (
    <form onSubmit={save} className="flex min-block-0 flex-1 flex-col">
      <header className="flex block-13 flex-none items-center">
        {stored === null ? (
          <p className="px-5 text-lead leading-none font-semibold">Traktoulette</p>
        ) : (
          <div className="ps-2">
            <BackButton />
          </div>
        )}
      </header>
      <div
        ref={steps}
        className="flex min-block-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 pbs-1 pbe-4 [scrollbar-width:none]"
      >
        <div className="mbs-auto flex flex-col gap-5">
          <h1 className="font-display text-title leading-none uppercase">Your Trakt app</h1>
          <section>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-lead leading-[1.3] font-semibold">1. Create the app</h2>
              <p className="text-read leading-[1.45]">Trakt asks for a verified GitHub account.</p>
            </div>
            <a
              href="https://developer.trakt.tv/apps"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-block-11 items-center text-ui font-semibold text-signal underline underline-offset-4"
            >
              Create an app on Trakt
            </a>
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-lead leading-[1.3] font-semibold">2. Copy these into it</h2>
            <div>
              <CopyValue label="Redirect URI" value={REDIRECT_URI} />
              <CopyValue label="Allowed origin" value={window.location.origin} />
            </div>
          </section>
          <section onFocus={reveal} className="flex flex-col gap-2">
            <h2 className="text-lead leading-[1.3] font-semibold">3. Paste its client ID</h2>
            <TextField
              label="Client ID"
              value={value}
              note="Trakt shows it after you create the app."
              warning={
                match({ isChanged, isSignedIn, hasUnsent })
                  .with(
                    { isChanged: true, isSignedIn: true },
                    () => "Saving a new ID signs you out. Ratings not sent yet will be lost.",
                  )
                  .with({ isChanged: true, hasUnsent: true }, () => "Ratings not sent yet will be lost.")
                  .with({ isChanged: false }, { isSignedIn: false, hasUnsent: false }, () => null)
                  .exhaustive()
              }
              error={
                rejected ? "This is not a client ID. Copy it again from your Trakt app." : null
              }
              onChange={edit}
            />
          </section>
        </div>
      </div>
      <SpinButton
        type="submit"
        kind={signsOut ? "long" : "spin"}
        disabled={clientId === "" || clientId === stored || rejected}
      >
        {signsOut ? "Save and sign out" : "Save"}
      </SpinButton>
    </form>
  );
};
