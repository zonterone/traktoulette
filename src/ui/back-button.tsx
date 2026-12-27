import { useRouter } from "@tanstack/react-router";
import { IconButton } from "./icon-button";

export const BackButton = () => {
  const router = useRouter();

  const back = () => {
    if (router.history.canGoBack()) {
      router.history.back();
      return;
    }
    void router.navigate({ to: "/", replace: true });
  };

  return (
    <IconButton label="Back to start" onClick={back}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </IconButton>
  );
};
