import React from "react";
import ReactDOM from "react-dom/client";
import { MermaidCheckApp } from "./components/MermaidCheckApp.js";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MermaidCheckApp />
  </React.StrictMode>
);
