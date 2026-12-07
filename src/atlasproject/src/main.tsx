import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AskPanel from "./AskPanel";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AskPanel />
  </StrictMode>,
);
