import { Hono } from "hono";
import { getStore } from "@netlify/blobs";
import catalogue from "../../src/data/catalogue.json" with { type: "json" };
import { PAPERS } from "../../src/wrap/papers.ts";
import { RIBBONS } from "../../src/wrap/ribbons.ts";
import { STICKERS } from "../../src/wrap/stickers.ts";

export type Aisle = "books" | "music" | "films";

// A gift is the idea of a book, record or film: its cover, its details and
// where to find it, not access to the work itself.
export type GiftItem = {
  id: string;
  aisle: Aisle;
  title: string;
  creator: string;
  year?: number;
  genre?: string;
  art: string; // cover url with {n} for the size
  aspect: number;
  link?: string;
  note?: string; // our shelf-talker, for things from our shelves
};
export type Sticker = { id: string; x: number; y: number; r: number };
export type GiftDesign = { paper: string; ribbon: string; tie: "cross" | "band" | "none"; stickers: Sticker[]; seed: number };
export type Gift = {
  id: string;
  item: GiftItem;
  design: GiftDesign;
  tag: { to: string; from: string; note: string };
  createdAt: string;
  openedAt?: string;
  // how well the sender knew them, answered after the unwrap
  verdict?: { pick: Verdict; at: string };
};
export const VERDICTS = ["nailed", "close", "miss", "have"] as const;
export type Verdict = (typeof VERDICTS)[number];

const AISLES: Aisle[] = ["books", "music", "films"];
const ITEMS = catalogue.items as Record<string, GiftItem>;
const PAPER_IDS = new Set(PAPERS.map((p) => p.id as string));
const RIBBON_IDS = new Set(RIBBONS.map((r) => r.id));
const STICKER_IDS = new Set(STICKERS.map((s) => s.id as string));
const TIES = new Set(["cross", "band", "none"]);

// ---------------------------------------------------------------------------
// Special orders: anything not on our shelves, found in Apple's catalogue.
// The server is long-lived, so lookups are cached in memory.
// ---------------------------------------------------------------------------
const cache = new Map<string, { at: number; value: unknown }>();
const CACHE_MS = 1000 * 60 * 30;
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as T;
  const value = await load();
  if (cache.size >= 800) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function itunes(path: string): Promise<any[]> {
  const res = await fetch(`https://itunes.apple.com/${path}`, { headers: { "User-Agent": "apollo-gift-shop/1.0" } });
  if (!res.ok) throw new Error(`Apple catalogue ${res.status}`);
  return (await res.json()).results ?? [];
}

const artTemplate = (url?: string) => (url ? url.replace(/\/\d+x\d+bb\.\w+$/, "/{n}x{n}bb.jpg") : "");
const cleanLink = (url?: string) => url?.replace(/\?.*$/, "");
const JUNK = /summary|study guide|supersummary|workbook|conversation starters|trivia|karaoke|tribute|lullaby|in the style of/i;

// Cover proportions from the small thumbnail (a bounded box, so its shape is the cover's).
async function aspectOf(art: string, fallback: number) {
  if (!art) return fallback;
  return cached(`aspect:${art}`, async () => {
    try {
      const buf = new Uint8Array(await (await fetch(art.replaceAll("{n}", "120"))).arrayBuffer());
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) break;
        const m = buf[i + 1], len = (buf[i + 2] << 8) | buf[i + 3];
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
          const h = (buf[i + 5] << 8) | buf[i + 6], w = (buf[i + 7] << 8) | buf[i + 8];
          return Math.round((w / h) * 1000) / 1000;
        }
        i += 2 + len;
      }
    } catch {
      /* use the fallback */
    }
    return fallback;
  });
}

async function toItem(r: any, aisle: Aisle): Promise<GiftItem | null> {
  const appleId = String(aisle === "music" ? r.collectionId : r.trackId);
  const title = (aisle === "music" ? r.collectionName : r.trackName) ?? "";
  if (!appleId || !title || JUNK.test(title)) return null;
  const art = artTemplate(r.artworkUrl100 ?? r.artworkUrl60);
  return {
    id: `x-${aisle[0]}-${appleId}`,
    aisle,
    title: title.replace(/\s*\((Unabridged|Deluxe Edition|Remastered)\)$/i, ""),
    creator: r.artistName ?? "",
    year: Number(String(r.releaseDate ?? "").slice(0, 4)) || undefined,
    genre: r.primaryGenreName ?? r.genres?.find((g: string) => g !== "Books"),
    art,
    aspect: aisle === "music" ? 1 : await aspectOf(art, aisle === "films" ? 0.667 : 0.66),
    link: cleanLink(r.collectionViewUrl ?? r.trackViewUrl),
  };
}

async function search(aisle: Aisle, q: string): Promise<GiftItem[]> {
  return cached(`search:${aisle}:${q.toLowerCase()}`, async () => {
    const term = encodeURIComponent(q);
    let results: any[];
    if (aisle === "books") results = await itunes(`search?country=us&media=ebook&entity=ebook&limit=24&term=${term}`);
    else if (aisle === "music") results = await itunes(`search?country=us&media=music&entity=album&limit=24&term=${term}`);
    // Apple's film search is gone; the general search still turns up feature films.
    else results = (await itunes(`search?country=us&media=all&limit=50&term=${term}`)).filter((r) => r.kind === "feature-movie");
    const items = await Promise.all(results.slice(0, 18).map((r) => toItem(r, aisle)));
    return items.filter((x): x is GiftItem => !!x);
  });
}

async function lookupItem(id: string): Promise<GiftItem | null> {
  if (ITEMS[id]) return ITEMS[id];
  const m = id.match(/^x-([bmf])-(\d{4,15})$/);
  if (!m) return null;
  const aisle = ({ b: "books", m: "music", f: "films" } as const)[m[1] as "b" | "m" | "f"];
  return cached(`item:${id}`, async () => {
    const [r] = await itunes(`lookup?country=us&id=${m[2]}`);
    return r ? toItem(r, aisle) : null;
  });
}

// ---------------------------------------------------------------------------
// Charts: what people are buying right now, from Apple's top-paid iTunes
// charts (books, albums, films). Trending is the overall charts; Christmas
// picks the Christmas titles out of the overall and genre charts, so it's
// this year's sellers alongside the old favourites still selling.
// ---------------------------------------------------------------------------
type ChartKind = "toppaidebooks" | "topalbums" | "topmovies";
const XMAS = /christmas|holiday|santa|no[eë]l|mistletoe|yule|december|sleigh|reindeer|jingle|gingerbread|grinch|nutcracker|snowed[- ]in|north pole|xmas|scrooge|nativity|advent\b|home alone|polar express|love actually|^elf\b|miracle on 34th|krampus|klaus\b/i;
const CHART_SIZE = 12;

async function chart(kind: ChartKind, genre?: number): Promise<any[]> {
  return cached(`chart:${kind}:${genre ?? "all"}`, async () => {
    const res = await fetch(`https://itunes.apple.com/us/rss/${kind}/limit=100${genre ? `/genre=${genre}` : ""}/json`, {
      headers: { "User-Agent": "apollo-gift-shop/1.0" },
    });
    if (!res.ok) throw new Error(`Apple chart ${res.status}`);
    const entry = (await res.json()).feed?.entry ?? [];
    return Array.isArray(entry) ? entry : [entry];
  });
}

const tidyTitle = (t: string) =>
  t
    .replace(/\s*[([][^)\]]*(edition|deluxe|mix|remaster|soundtrack|version|anniversary|unabridged|expanded|winner|prize)[^)\]]*[)\]]/gi, "")
    .trim();
const isChristmas = (e: any) => XMAS.test(e["im:name"]?.label ?? "") || /holiday|christmas/i.test(e.category?.attributes?.label ?? "");

async function chartItem(e: any, aisle: Aisle): Promise<GiftItem | null> {
  const appleId = e.id?.attributes?.["im:id"];
  const title = tidyTitle(e["im:name"]?.label ?? "");
  if (!appleId || !title || JUNK.test(title)) return null;
  const art = artTemplate(e["im:image"]?.at(-1)?.label);
  const link = (Array.isArray(e.link) ? e.link[0] : e.link)?.attributes?.href;
  const creator = e["im:artist"]?.label ?? "";
  return {
    id: `x-${aisle[0]}-${appleId}`,
    aisle,
    title,
    creator: creator === "Unknown" ? "" : creator,
    year: Number(String(e["im:releaseDate"]?.label ?? "").slice(0, 4)) || undefined,
    genre: e.category?.attributes?.label,
    art,
    aspect: aisle === "music" ? 1 : await aspectOf(art, aisle === "films" ? 0.667 : 0.66),
    link: cleanLink(link),
  };
}

// The first `n` entries across several charts, taken in turn from each so no one chart crowds the rest.
function interleave(lists: any[][], keep: (e: any) => boolean, n: number) {
  const seen = new Set<string>(), out: any[] = [];
  const queues = lists.map((l) => l.filter(keep));
  for (let i = 0; out.length < n && queues.some((q) => i < q.length); i++)
    for (const q of queues) {
      const e = q[i], id = e?.id?.attributes?.["im:id"];
      if (e && id && !seen.has(id) && out.length < n) seen.add(id), out.push(e);
    }
  return out;
}

const KIND: Record<Aisle, ChartKind> = { books: "toppaidebooks", music: "topalbums", films: "topmovies" };
// Genre charts where Christmas titles turn up: Romance, Mysteries, Fiction, Cookbooks;
// Holiday albums; Holiday films.
const XMAS_GENRES: Record<Aisle, number[]> = { books: [9003, 9032, 9031, 9028], music: [8], films: [4420] };

async function charts() {
  return cached("charts", async () => {
    const shelf = async (aisle: Aisle, christmas: boolean) => {
      const lists = [await chart(KIND[aisle])];
      if (christmas) lists.push(...(await Promise.all(XMAS_GENRES[aisle].map((g) => chart(KIND[aisle], g).catch(() => [])))));
      // the overall chart first for Christmas too: that's where the biggest sellers are
      const picked = christmas ? interleave([lists[0]], isChristmas, CHART_SIZE * 2).concat(interleave(lists.slice(1), isChristmas, CHART_SIZE * 2)) : lists[0].filter((e) => !isChristmas(e));
      const items = (await Promise.all(picked.map((e) => chartItem(e, aisle)))).filter((x): x is GiftItem => !!x);
      return [...new Map(items.map((i) => [i.id, i])).values()].slice(0, CHART_SIZE);
    };
    const all = async (christmas: boolean) => {
      const [books, music, films] = await Promise.all(AISLES.map((a) => shelf(a, christmas).catch(() => [])));
      return { books, music, films };
    };
    const [trending, christmas] = await Promise.all([all(false), all(true)]);
    return { updated: new Date().toISOString(), trending, christmas };
  });
}

// ---------------------------------------------------------------------------
// Gift storage: Netlify Blobs in production, in memory for plain local dev.
// ---------------------------------------------------------------------------
type GiftStore = { get(id: string): Promise<Gift | null>; set(id: string, gift: Gift): Promise<void> };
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

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);

function cleanDesign(d: any): GiftDesign | string {
  if (!d || typeof d !== "object") return "Wrap it first.";
  if (!PAPER_IDS.has(d.paper)) return "We don't stock that paper.";
  if (!RIBBON_IDS.has(d.ribbon)) return "We don't stock that ribbon.";
  if (!TIES.has(d.tie)) return "Pick how the ribbon's tied.";
  const stickers: Sticker[] = [];
  for (const s of Array.isArray(d.stickers) ? d.stickers.slice(0, 14) : []) {
    if (!s || !STICKER_IDS.has(s.id)) continue;
    stickers.push({ id: s.id, x: num(s.x, 0, 1, 0.5), y: num(s.y, 0, 1, 0.5), r: Math.round(num(s.r, -360, 360, 0)) });
  }
  return { paper: d.paper, ribbon: d.ribbon, tie: d.tie, stickers, seed: Math.round(num(d.seed, 1, 1e9, 1)) };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
const app = new Hono();

app.get("/api/health", (c) => c.json({ ok: true, cached: cache.size }));

app.get("/api/search", async (c) => {
  const aisle = c.req.query("aisle") as Aisle;
  if (!AISLES.includes(aisle)) return c.json({ error: "Unknown aisle" }, 400);
  const q = clip(c.req.query("q"), 100);
  if (q.length < 2) return c.json({ aisle, q, items: [] });
  try {
    const items = await search(aisle, q);
    c.header("Cache-Control", "public, max-age=600");
    return c.json({ aisle, q, items });
  } catch (err) {
    console.error("[search]", err);
    return c.json({ error: "The stockroom's busy. Try again in a minute." }, 502);
  }
});

app.get("/api/charts", async (c) => {
  try {
    const data = await charts();
    c.header("Cache-Control", "public, max-age=1800");
    return c.json(data);
  } catch (err) {
    console.error("[charts]", err);
    return c.json({ error: "The charts are being updated. Try again in a minute." }, 502);
  }
});

app.get("/api/item/:id", async (c) => {
  try {
    const item = await lookupItem(c.req.param("id"));
    if (!item) return c.json({ error: "We couldn't find that one." }, 404);
    c.header("Cache-Control", "public, max-age=3600");
    return c.json(item);
  } catch (err) {
    console.error("[item]", err);
    return c.json({ error: "The stockroom's busy. Try again in a minute." }, 502);
  }
});

app.post("/api/gifts", async (c) => {
  const body = await c.req.json().catch(() => null);
  const id = clip(body?.item?.id, 40);
  let item: GiftItem | null = null;
  try {
    item = await lookupItem(id);
  } catch (err) {
    console.error("[gift item]", err);
    return c.json({ error: "We couldn't check that one in the stockroom. Try again." }, 502);
  }
  if (!item) return c.json({ error: "Pick something to wrap first." }, 400);
  const design = cleanDesign(body?.design);
  if (typeof design === "string") return c.json({ error: design }, 400);

  const gift: Gift = {
    id: newId(),
    item,
    design,
    tag: { to: clip(body?.tag?.to, 24), from: clip(body?.tag?.from, 24), note: clip(body?.tag?.note, 280) },
    createdAt: new Date().toISOString(),
  };
  await gifts().set(gift.id, gift);
  return c.json({ id: gift.id }, 201);
});

app.get("/api/gifts/:id", async (c) => {
  const gift = await gifts().get(c.req.param("id"));
  if (!gift) return c.json({ error: "We couldn't find that gift. Check the link?" }, 404);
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

app.post("/api/gifts/:id/verdict", async (c) => {
  const body = await c.req.json().catch(() => null);
  const pick = body?.pick as Verdict;
  if (!VERDICTS.includes(pick)) return c.json({ error: "Pick one of the answers." }, 400);
  const s = gifts();
  const gift = await s.get(c.req.param("id"));
  if (!gift) return c.json({ error: "We couldn't find that gift." }, 404);
  gift.verdict = { pick, at: new Date().toISOString() };
  gift.openedAt ??= gift.verdict.at;
  await s.set(gift.id, gift);
  return c.json({ verdict: gift.verdict });
});

// Page routes are rewritten to index.html before they reach the server, but if
// one ever does get here (`netlify serve` sends it everything), send the
// browser to the front door with the page to open, so a gift link never dead-ends.
export const PAGE_ROUTE = /^\/(?:(?:g|item|wrap|sent)\/[\w-]{1,40}|books|records|films)\/?$/;
app.get("*", (c) => {
  const url = new URL(c.req.url);
  if (!PAGE_ROUTE.test(url.pathname)) return c.json({ error: "Not found" }, 404);
  const q = new URLSearchParams(url.search);
  q.set("go", url.pathname);
  return c.redirect(`/?${q}`, 302);
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
