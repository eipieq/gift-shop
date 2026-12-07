import { Hono } from "hono";
import { getStore } from "@netlify/blobs";

export type Aisle = "books" | "records" | "films";

export type Item = {
  id: string;
  aisle: Aisle;
  title: string;
  creator: string;
  year?: string;
  cover?: string;
  url?: string;
};

export type Gift = {
  id: string;
  item: Item;
  wrap: { paper: string; bow: string };
  tag: { to: string; from: string; note: string };
  createdAt: string;
  openedAt?: string;
};

const AISLES: Aisle[] = ["books", "records", "films"];

// What each aisle shows before anyone searches.
// Films: an empty query lists these public-domain classics.
const FEATURED_FILMS = [
  "Its A Wonderful Life", "Nosferatu", "Metropolis", "The General", "His Girl Friday", "Charade",
  "The Kid", "Sherlock Jr", "Night of the Living Dead", "Safety Last", "The Little Shop of Horrors", "Scrooge",
];
const FEATURED: Record<Aisle, string> = {
  books: "winter",
  records: "Vince Guaraldi",
  films: "",
};

// ---------------------------------------------------------------------------
// Catalogue search. The server is long-lived, so we keep a small in-memory
// cache of upstream results across requests.
// ---------------------------------------------------------------------------
const cache = new Map<string, { at: number; items: Item[] }>();
const CACHE_MS = 1000 * 60 * 30;
const CACHE_MAX = 500;

async function fetchJSON(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "gift-shop/0.1 (netlify unwrapped)" } });
  if (!res.ok) throw new Error(`Upstream ${res.status} for ${new URL(url).host}`);
  return res.json();
}

function bigArtwork(url?: string) {
  return url?.replace(/\/\d+x\d+bb\./, "/600x600bb.");
}

async function searchBooks(q: string): Promise<Item[]> {
  const u = new URL("https://openlibrary.org/search.json");
  u.searchParams.set("q", q);
  u.searchParams.set("limit", "24");
  u.searchParams.set("fields", "key,title,author_name,first_publish_year,cover_i");
  const data = await fetchJSON(u.toString());
  return (data.docs ?? [])
    .filter((d: any) => d.cover_i)
    .map((d: any) => ({
      id: `ol:${d.key}`,
      aisle: "books" as const,
      title: d.title,
      creator: d.author_name?.[0] ?? "Unknown author",
      year: d.first_publish_year ? String(d.first_publish_year) : undefined,
      cover: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
      url: `https://openlibrary.org${d.key}`,
    }));
}

async function searchRecords(q: string): Promise<Item[]> {
  const u = new URL("https://itunes.apple.com/search");
  u.searchParams.set("term", q);
  u.searchParams.set("limit", "24");
  u.searchParams.set("media", "music");
  u.searchParams.set("entity", "album");
  const data = await fetchJSON(u.toString());
  return (data.results ?? []).map((r: any) => ({
    id: `it:${r.collectionId}`,
    aisle: "records" as const,
    title: r.collectionName,
    creator: r.artistName ?? "",
    year: r.releaseDate ? r.releaseDate.slice(0, 4) : undefined,
    cover: bigArtwork(r.artworkUrl100),
    url: r.collectionViewUrl,
  }));
}

// Films come from the Internet Archive's public-domain feature films,
// so the recipient can actually watch the gift for free.
async function searchFilms(q: string): Promise<Item[]> {
  const terms = q.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim();
  const titles = terms ? `title:(${terms})` : `(${FEATURED_FILMS.map((t) => `title:("${t}")`).join(" OR ")})`;
  const query = `${titles} AND mediatype:movies AND collection:feature_films`;
  const u = new URL("https://archive.org/advancedsearch.php");
  u.searchParams.set("q", query);
  for (const f of ["identifier", "title", "year", "creator"]) u.searchParams.append("fl[]", f);
  u.searchParams.set("rows", "24");
  u.searchParams.append("sort[]", "downloads desc");
  u.searchParams.set("output", "json");
  const data = await fetchJSON(u.toString());
  // The archive has many uploads of the same film; keep the most-watched one.
  const seen = new Set<string>();
  const docs = (data.response?.docs ?? []).filter((d: any) => {
    const key = String(d.title ?? "")
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]| - .*$|ipod|dvd.?quality|restored|version[s]?/g, "")
      .replace(/[^a-z0-9]/g, "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return docs.map((d: any) => ({
    id: `ia:${d.identifier}`,
    aisle: "films" as const,
    title: String(d.title ?? d.identifier).replace(/\s*\(\d{4}\)\s*$/, ""),
    creator: Array.isArray(d.creator) ? d.creator[0] : d.creator ?? "",
    year: d.year ? String(d.year) : undefined,
    cover: `https://archive.org/services/img/${d.identifier}`,
    url: `https://archive.org/details/${d.identifier}`,
  }));
}

async function search(aisle: Aisle, q: string): Promise<Item[]> {
  const key = `${aisle}:${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
  const items =
    aisle === "books" ? await searchBooks(q) : aisle === "records" ? await searchRecords(q) : await searchFilms(q);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), items });
  return items;
}

// ---------------------------------------------------------------------------
// Gift storage: Netlify Blobs in production, in-memory when Blobs is not
// configured (plain local dev without `netlify dev`).
// ---------------------------------------------------------------------------
type GiftStore = {
  get(id: string): Promise<Gift | null>;
  set(id: string, gift: Gift): Promise<void>;
};

const memory = new Map<string, Gift>();
let store: GiftStore | null = null;

function gifts(): GiftStore {
  if (store) return store;
  try {
    const blobs = getStore({ name: "gifts", consistency: "strong" });
    store = {
      get: async (id) => (await blobs.get(id, { type: "json" })) as Gift | null,
      set: async (id, gift) => {
        await blobs.setJSON(id, gift);
      },
    };
  } catch {
    console.warn("[gifts] Netlify Blobs not configured, using in-memory store");
    store = {
      get: async (id) => memory.get(id) ?? null,
      set: async (id, gift) => {
        memory.set(id, gift);
      },
    };
  }
  return store;
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newId(len = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const safeUrl = (v: unknown) => {
  const s = clip(v, 500);
  return /^https:\/\//.test(s) ? s : undefined;
};
const ASSET = /^\/assets\/(wrap|paper|decor)\/[\w.-]+$/;

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
const app = new Hono();

app.get("/api/health", (c) => c.json({ ok: true, cached: cache.size }));

app.get("/api/search", async (c) => {
  const aisle = c.req.query("aisle") as Aisle;
  if (!AISLES.includes(aisle)) return c.json({ error: "Unknown aisle" }, 400);
  const q = clip(c.req.query("q"), 100) || FEATURED[aisle];
  c.header("Cache-Control", "public, max-age=300");
  try {
    const items = await search(aisle, q);
    return c.json({ aisle, q, items });
  } catch (err) {
    console.error("[search]", err);
    return c.json({ error: "The shelves are stuck. Try again in a moment." }, 502);
  }
});

app.post("/api/gifts", async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body?.item || !AISLES.includes(body.item.aisle)) return c.json({ error: "Pick something to wrap first." }, 400);

  const paper = clip(body.wrap?.paper, 200);
  const bow = clip(body.wrap?.bow, 200);
  if (!ASSET.test(paper) || !ASSET.test(bow)) return c.json({ error: "Unknown paper or bow." }, 400);

  const item: Item = {
    id: clip(body.item.id, 200),
    aisle: body.item.aisle,
    title: clip(body.item.title, 300) || "A mystery gift",
    creator: clip(body.item.creator, 200),
    year: clip(body.item.year, 10) || undefined,
    cover: safeUrl(body.item.cover),
    url: safeUrl(body.item.url),
  };
  const gift: Gift = {
    id: newId(),
    item,
    wrap: { paper, bow },
    tag: {
      to: clip(body.tag?.to, 60),
      from: clip(body.tag?.from, 60),
      note: clip(body.tag?.note, 280),
    },
    createdAt: new Date().toISOString(),
  };
  await gifts().set(gift.id, gift);
  return c.json({ id: gift.id }, 201);
});

app.get("/api/gifts/:id", async (c) => {
  const gift = await gifts().get(c.req.param("id"));
  if (!gift) return c.json({ error: "We couldn't find that gift." }, 404);
  return c.json(gift);
});

app.post("/api/gifts/:id/open", async (c) => {
  const s = gifts();
  const gift = await s.get(c.req.param("id"));
  if (!gift) return c.json({ error: "We couldn't find that gift." }, 404);
  if (!gift.openedAt) {
    gift.openedAt = new Date().toISOString();
    await s.set(gift.id, gift);
  }
  return c.json({ openedAt: gift.openedAt });
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
