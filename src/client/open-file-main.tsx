import React from "react";
import ReactDOM from "react-dom/client";
import { OpenFileApp } from "./components/OpenFileApp.js";
import "./styles.css";

// Same as the quick-note page: a registered service worker is what makes
// Chromium offer to install the page, and installing it is what registers
// the manifest's file_handlers with the OS ("Open with" for .md files).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/open-file-sw.js", { scope: "/open-file.html" }).catch(() => {});
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <OpenFileApp />
  </React.StrictMode>
);
