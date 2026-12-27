import { Outlet } from "@tanstack/react-router";

export const Shell = () => (
  <div className="flex block-dvh min-block-140">
    <main className="m-auto flex block-full max-block-[932px] inline-full max-inline-[430px] flex-col pbs-[max(47px,env(safe-area-inset-top))] [@media(display-mode:standalone)]:pbs-[max(10px,env(safe-area-inset-top))] pbe-[max(34px,env(safe-area-inset-bottom))]">
      <Outlet />
    </main>
  </div>
);
