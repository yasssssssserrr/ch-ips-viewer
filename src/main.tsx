import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import "@/i18n";
import "./styles.css";
import { App } from "./App";
import { ViewerProvider } from "./state/viewer";

const root = document.getElementById("root");
if (!root) throw new Error("#root missing");
createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <ViewerProvider>
        <App />
      </ViewerProvider>
    </HashRouter>
  </StrictMode>,
);
