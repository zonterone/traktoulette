import { useState } from "react";

type Props = { src: string | null; isHidden: boolean };

export const Poster = ({ src, isHidden }: Props) => {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  const isMissing = src === null || status === "failed";

  return (
    <div
      aria-hidden={isHidden}
      className="absolute inset-x-0 inset-bs-0 aspect-2/3 min-block-[calc(100%-190px)] overflow-clip bg-panel aria-hidden:opacity-0"
    >
      {!isMissing && (
        <img
          crossOrigin="anonymous"
          src={src}
          alt="Movie poster"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
          className={`block-full inline-full object-cover ${status === "loading" ? "invisible" : ""}`}
        />
      )}
      {(isMissing || status === "loading") && (
        <p className="absolute inset-x-0 inset-bs-[34%] text-center text-ui">
          {isMissing ? "No poster" : "Loading poster"}
        </p>
      )}
    </div>
  );
};
