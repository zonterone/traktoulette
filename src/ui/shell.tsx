import { Outlet, useRouteContext } from "@tanstack/react-router";
import { useEffect } from "react";

export const Shell = () => {
  const { recorder } = useRouteContext({ from: "__root__" });
  useEffect(() => recorder.run(), [recorder]);

  return (
    <div className="flex block-dvh min-block-140 [@media(display-mode:standalone)]:block-screen">
      <main className="m-auto flex block-full max-block-[932px] inline-full max-inline-[430px] flex-col overflow-clip pbs-(--top-space) [--top-space:max(47px,env(safe-area-inset-top))] [@media(display-mode:standalone)]:[--top-space:env(safe-area-inset-top,0px)] pbe-[max(34px,env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
    </div>
  );
};
