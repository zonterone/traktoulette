import { BackButton } from "../ui/back-button";

// TODO(#8): add the weighting switch, the client ID row and the Trakt account
export const Settings = () => (
  <>
    <header className="flex-none ps-2">
      <BackButton />
    </header>
    <div className="flex min-block-0 flex-1 flex-col justify-end px-5 pbe-4">
      <h1 className="font-display text-phrase leading-[1.12] uppercase">Settings</h1>
    </div>
  </>
);
