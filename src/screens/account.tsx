import { useNavigate } from "@tanstack/react-router";
import { Cell } from "../ui/cell";
import { useSignOut } from "../use-sign-out";
import { useUsername } from "../use-username";

export const Account = () => {
  const navigate = useNavigate();
  const username = useUsername();
  const signOut = useSignOut();

  const leave = () => {
    signOut();
    void navigate({ to: "/" });
  };

  return (
    <>
      <div className="flex-none border-bs-2 border-panel px-5 pbs-3.5 pbe-4.5 leading-[1.3]">
        <p className="text-caption text-muted">Trakt account</p>
        <p className="min-block-[1.3em] text-lead font-semibold">{username}</p>
      </div>
      <Cell kind="action" isPush label="Sign out" onClick={leave} />
    </>
  );
};
