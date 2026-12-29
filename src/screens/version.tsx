import { useState } from "react";
import { TextAction } from "../ui/text-action";
import { checkForUpdate } from "../update";

const TEXTS = {
  idle: "Updates by itself",
  checking: "Checking",
  latest: "Up to date",
  postponed: "Updates at the next launch",
  unreachable: "Can’t reach the site",
  broken: "The update didn’t install",
};

export const Version = () => {
  const [status, setStatus] = useState<keyof typeof TEXTS>("idle");
  const version = document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content;
  if (version === undefined) return null;

  const check = async () => {
    if (status === "checking") return;
    setStatus("checking");
    setStatus(await checkForUpdate(navigator.serviceWorker));
  };

  return (
    <div className="flex flex-none items-center justify-between gap-4 border-bs-2 border-panel px-5 pbs-3.5 pbe-4.5 leading-[1.3]">
      <div>
        <p className="text-caption text-muted">{`Version ${version}`}</p>
        <p role="status" className="text-lead font-semibold">{TEXTS[status]}</p>
      </div>
      <TextAction label="Check" onClick={() => void check()} />
    </div>
  );
};
