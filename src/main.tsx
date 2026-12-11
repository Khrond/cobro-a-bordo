import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Fuentes servidas desde la app (funcionan sin conexión y sin llamar a Google)
import "@fontsource/red-hat-text/500.css";
import "@fontsource/red-hat-text/700.css";
import "@fontsource/radio-canada-big/400.css";
import "@fontsource/radio-canada-big/500.css";
import "@fontsource/radio-canada-big/600.css";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
