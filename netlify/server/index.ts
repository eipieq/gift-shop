// Netlify Server entry: a long-lived Node server that owns /api/*.
// The Hono app exposes a `fetch` method, which Netlify Server accepts as-is.
import app from "./app.ts";

export const config = {
  path: "/api/*",
};

export default app;
