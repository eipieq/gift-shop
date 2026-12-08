import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "allo-font"; // Allo by Josh Puckett, SIL OFL 1.1: https://allo.joshpuckett.me
import "@radix-ui/themes/styles.css";
import "@teamofsilicons/silicon-ui/styles.css"; // Silicon UI foundations: colour, type, space, corners, motion
import { Theme } from "@radix-ui/themes";
import "./styles.css";

// Arriving at /?go=/g/abc (see the server's page-route fallback): open that page.
const params = new URLSearchParams(location.search);
const go = params.get("go");
if (go && /^\/(?:(?:g|item|wrap|sent)\/[\w-]{1,40}|books|records|films|find|trending)\/?$/.test(go)) {
  params.delete("go");
  const rest = params.toString();
  history.replaceState(null, "", go + (rest ? `?${rest}` : ""));
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Theme accentColor="blue" grayColor="gray" radius="medium">
      <App />
    </Theme>
  </StrictMode>,
);
