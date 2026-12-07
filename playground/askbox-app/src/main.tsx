import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AskBox from "./AskBox";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AskBox />
  </StrictMode>,
);
