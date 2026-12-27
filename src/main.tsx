import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/league-gothic/400.css";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createApp } from "./app";
import { keepUpdated } from "./update";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

const start = () => createRoot(root).render(<StrictMode>{createApp()}</StrictMode>);

const launch = () => {
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    void keepUpdated(navigator.serviceWorker, start);
    return;
  }
  start();
};

launch();
