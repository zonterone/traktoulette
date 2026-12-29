import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useState } from "react";
import { useStore } from "zustand";
import { BackButton } from "../ui/back-button";
import { Row } from "../ui/row";
import { Sheet } from "../ui/sheet";
import { Switch } from "../ui/switch";
import { tapOutside } from "../ui/tap-outside";
import { useSignOut } from "../use-sign-out";
import { Account } from "./account";
import { SignOutPanel } from "./sign-out-panel";
import { Version } from "./version";

export const Settings = () => {
  const { device, trakt, recorder } = useRouteContext({ from: "__root__" });
  const { clientId, isWeighted, saveWeighted } = useStore(device);
  const { session } = useStore(trakt.access);
  const navigate = useNavigate();
  const signOut = useSignOut();
  const [isAsking, setAsking] = useState(false);

  const leave = () => {
    signOut();
    void navigate({ to: "/" });
  };

  return (
    <div onClick={tapOutside(() => setAsking(false))} className="relative flex min-block-0 flex-1 flex-col">
      <header className="flex-none ps-2">
        <BackButton />
      </header>
      <div
        inert={isAsking}
        className="flex min-block-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]"
      >
        <h1 className="mbs-auto flex-none px-5 pbe-4 font-display text-phrase leading-[1.12] uppercase">Settings</h1>
        <Switch
          label="Movies that waited longer come up more often"
          isOn={isWeighted}
          onFlip={saveWeighted}
        />
        {clientId !== null && (
          <Row label="Client ID" title={clientId} onClick={() => void navigate({ to: "/setup" })} />
        )}
        {session !== null && (
          <Account
            onSignOut={() => (recorder.unsent.getState().choices.length > 0 ? setAsking(true) : leave())}
          />
        )}
        <Version />
        <p className="flex-none border-bs-2 border-panel px-5 pbs-3 text-caption leading-[1.3] text-muted">
          Traktoulette uses Trakt but is not endorsed or certified by Trakt.
        </p>
      </div>
      {isAsking && (
        <Sheet>
          <SignOutPanel onSignOut={leave} onCancel={() => setAsking(false)} />
        </Sheet>
      )}
    </div>
  );
};
