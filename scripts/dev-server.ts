// Local stand-in for Netlify Server: serves the same Hono app on Node.
// Vite proxies /api to this port. Use `netlify dev` to test with real Blobs.
import { serve } from "@hono/node-server";
import app from "../netlify/server/app.ts";

const port = Number(process.env.API_PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`api ready on http://localhost:${port}`));
