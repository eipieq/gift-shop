import { Hono } from "hono";
import { getStore } from "@netlify/blobs";

export type Aisle = "books" | "records" | "films";

// A gift is the idea of a book, album or film: we keep its cover and details,
// not access to the work itself.
export type Item = {
  id: string;
  aisle: Aisle;
  title: string;
  creator: string;
  year?: string;
  genre?: string;
  cover?: string;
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

// ---------------------------------------------------------------------------
// Catalogue. Each aisle opens on what's trending right now; search goes
// beyond it where a keyless source exists. The server is long-lived, so
// upstream results are cached in memory across requests.
// ---------------------------------------------------------------------------
const cache = new Map<string, { at: number; items: Item[] }>();
const CACHE_MS = 1000 * 60 * 30;
const CACHE_MAX = 500;

async function cached(key: string, load: () => Promise<Item[]>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
  const items = await load();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), items });
  return items;
}

async function fetchJSON(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "apollo-gifts/0.2 (netlify unwrapped)" } });
  if (!res.ok) throw new Error(`Upstream ${res.status} for ${new URL(url).host}`);
  return res.json();
}

const resize = (url: string | undefined, size: string) => url?.replace(/\/\d+x\d+bb\./, `/${size}bb.`);
const year = (s?: string) => (s ? String(s).slice(0, 4) : undefined);

// Books: Open Library (trending this week, or search).
function olBook(d: any): Item {
  return {
    id: `ol:${d.key}`,
    aisle: "books",
    title: d.title,
    creator: d.author_name?.[0] ?? "Unknown author",
    year: d.first_publish_year ? String(d.first_publish_year) : undefined,
    cover: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
  };
}
const trendingBooks = () =>
  cached("books:trending", async () => {
    const data = await fetchJSON("https://openlibrary.org/trending/weekly.json?limit=40");
    return (data.works ?? []).filter((d: any) => d.cover_i).slice(0, 30).map(olBook);
  });
const searchBooks = (q: string) =>
  cached(`books:${q}`, async () => {
    const u = new URL("https://openlibrary.org/search.json");
    u.searchParams.set("q", q);
    u.searchParams.set("limit", "30");
    u.searchParams.set("fields", "key,title,author_name,first_publish_year,cover_i");
    const data = await fetchJSON(u.toString());
    return (data.docs ?? []).filter((d: any) => d.cover_i).map(olBook);
  });

// Music: Apple Music most-played albums, or iTunes album search.
const trendingRecords = () =>
  cached("records:trending", async () => {
    const data = await fetchJSON("https://rss.marketingtools.apple.com/api/v2/us/music/most-played/30/albums.json");
    return (data.feed?.results ?? []).map((r: any) => ({
      id: `am:${r.id}`,
      aisle: "records" as const,
      title: r.name,
      creator: r.artistName ?? "",
      year: year(r.releaseDate),
      genre: r.genres?.find((g: any) => g.name !== "Music")?.name,
      cover: resize(r.artworkUrl100, "600x600"),
    }));
  });
const searchRecords = (q: string) =>
  cached(`records:${q}`, async () => {
    const u = new URL("https://itunes.apple.com/search");
    u.searchParams.set("term", q);
    u.searchParams.set("limit", "30");
    u.searchParams.set("media", "music");
    u.searchParams.set("entity", "album");
    const data = await fetchJSON(u.toString());
    return (data.results ?? []).map((r: any) => ({
      id: `am:${r.collectionId}`,
      aisle: "records" as const,
      title: r.collectionName,
      creator: r.artistName ?? "",
      year: year(r.releaseDate),
      genre: r.primaryGenreName,
      cover: resize(r.artworkUrl100, "600x600"),
    }));
  });

// Films: the iTunes top movies chart. iTunes movie search returns nothing,
// so searching films filters the top 100 instead.
const topFilms = () =>
  cached("films:top", async () => {
    const data = await fetchJSON("https://itunes.apple.com/us/rss/topmovies/limit=100/json");
    return (data.feed?.entry ?? []).map((e: any) => ({
      id: `it:${e.id?.attributes?.["im:id"]}`,
      aisle: "films" as const,
      title: e["im:name"]?.label ?? "",
      creator: e["im:artist"]?.label ?? "",
      year: year(e["im:releaseDate"]?.label),
      genre: e.category?.attributes?.label,
      cover: resize(e["im:image"]?.at(-1)?.label, "600x900"),
    }));
  });
const searchFilms = async (q: string) => {
  const needle = q.toLowerCase();
  return (await topFilms()).filter((f) => `${f.title} ${f.creator} ${f.genre}`.toLowerCase().includes(needle));
};

async function catalogue(aisle: Aisle, q: string): Promise<Item[]> {
  if (aisle === "books") return q ? searchBooks(q) : trendingBooks();
  if (aisle === "records") return q ? searchRecords(q) : trendingRecords();
  return q ? searchFilms(q) : (await topFilms()).slice(0, 30);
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
  const q = clip(c.req.query("q"), 100);
  try {
    const items = await catalogue(aisle, q);
    c.header("Cache-Control", "public, max-age=300");
    return c.json({ aisle, q, trending: !q, items });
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
    genre: clip(body.item.genre, 60) || undefined,
    cover: safeUrl(body.item.cover),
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
