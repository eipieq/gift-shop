import { Hono } from "hono";
import { getStore } from "@netlify/blobs";
import catalogue from "../../src/data/catalogue.json" with { type: "json" };
import { PAPERS } from "../../src/wrap/papers.ts";
import { RIBBONS } from "../../src/wrap/ribbons.ts";
import { STICKERS } from "../../src/wrap/stickers.ts";
import { askClerk, canAskClaude, type ClerkTurn } from "./clerk.ts";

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
  source?: string; // the site it was linked from, when it isn't in Apple's catalogue (MUBI, Letterboxd, ...)
  note?: string; // our shelf-talker, for things from our shelves
};
type Sticker = { id: string; x: number; y: number; r: number };
type GiftDesign = { paper: string; ribbon: string; tie: "cross" | "band" | "none"; stickers: Sticker[]; seed: number };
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

async function makeItem(
  aisle: Aisle,
  raw: { appleId?: string; title?: string; creator?: string; releaseDate?: string; genre?: string; artUrl?: string; link?: string },
): Promise<GiftItem | null> {
  const title = tidyTitle(raw.title ?? "");
  if (!raw.appleId || !title || JUNK.test(title)) return null;
  const art = artTemplate(raw.artUrl);
  return {
    id: `x-${aisle[0]}-${raw.appleId}`,
    aisle,
    title,
    creator: raw.creator === "Unknown" ? "" : (raw.creator ?? ""),
    year: Number(String(raw.releaseDate ?? "").slice(0, 4)) || undefined,
    genre: raw.genre,
    art,
    aspect: aisle === "music" ? 1 : await aspectOf(art, aisle === "films" ? 0.667 : 0.66),
    link: cleanLink(raw.link),
  };
}

const toItem = (r: any, aisle: Aisle) =>
  makeItem(aisle, {
    appleId: String((aisle === "music" ? r.collectionId : r.trackId) ?? ""),
    title: aisle === "music" ? r.collectionName : r.trackName,
    creator: r.artistName,
    releaseDate: r.releaseDate,
    genre: r.primaryGenreName ?? r.genres?.find((g: string) => g !== "Books"),
    artUrl: r.artworkUrl100 ?? r.artworkUrl60,
    link: r.collectionViewUrl ?? r.trackViewUrl,
  });

// Closest titles first: exact, then starts the same, then contains; a creator named in the query helps.
const norm = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\b(the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
function rank(items: GiftItem[], query: string) {
  const q = norm(query);
  const score = (i: GiftItem) => {
    const t = norm(i.title);
    let n = t === q ? 4 : q.startsWith(t) || t.startsWith(q) ? 3 : t.includes(q) || q.includes(t) ? 2 : 0;
    if (i.creator && norm(i.creator).split(" ").some((w) => w.length > 2 && q.includes(w))) n += 1;
    return n;
  };
  return items.map((i, at) => ({ i, at, n: score(i) })).sort((a, b) => b.n - a.n || a.at - b.at).map((x) => x.i);
}

// Apple's film search barely works, so films are also looked up in its film charts:
// overall and twelve genres, a thousand or so films people actually buy and rent.
const FILM_GENRES = [4401, 4403, 4404, 4405, 4406, 4408, 4409, 4410, 4412, 4413, 4416, 4420];
async function filmPool(q: string): Promise<GiftItem[]> {
  const lists = await Promise.all([chart("topmovies"), ...FILM_GENRES.map((g) => chart("topmovies", g).catch(() => []))]);
  const words = norm(q).split(" ").filter(Boolean);
  const seen = new Set<string>();
  const hits = lists.flat().filter((e) => {
    const id = e.id?.attributes?.["im:id"];
    const t = norm(`${e["im:name"]?.label ?? ""} ${e["im:artist"]?.label ?? ""}`);
    if (!id || seen.has(id) || !words.every((w) => t.includes(w))) return false;
    seen.add(id);
    return true;
  });
  return (await Promise.all(hits.slice(0, 12).map((e) => chartItem(e, "films")))).filter((x): x is GiftItem => !!x);
}

async function search(aisle: Aisle, q: string): Promise<GiftItem[]> {
  return cached(`search:${aisle}:${q.toLowerCase()}`, async () => {
    const term = encodeURIComponent(q);
    let results: any[];
    if (aisle === "books") results = await itunes(`search?country=us&media=ebook&entity=ebook&limit=24&term=${term}`);
    else if (aisle === "music") results = await itunes(`search?country=us&media=music&entity=album&limit=24&term=${term}`);
    // Apple's film search is gone; the general search still turns up feature films.
    else results = (await itunes(`search?country=us&media=all&limit=50&term=${term}`)).filter((r) => r.kind === "feature-movie");
    const items = (await Promise.all(results.slice(0, 18).map((r) => toItem(r, aisle)))).filter((x): x is GiftItem => !!x);
    if (aisle !== "films") return items;
    const pool = await filmPool(q).catch(() => []);
    return rank([...new Map([...pool, ...items].map((i) => [i.id, i])).values()], q).slice(0, 18);
  });
}

async function lookupItem(id: string): Promise<GiftItem | null> {
  if (ITEMS[id]) return ITEMS[id];
  if (/^l-[bmf]-[a-f0-9]{16}$/.test(id)) {
    const found = await linked().get(id);
    if (!found) return null;
    const { artFrom: _, ...item } = found;
    return item;
  }
  const m = id.match(/^x-([bmf])-(\d{4,15})$/);
  if (!m) return null;
  const aisle = ({ b: "books", m: "music", f: "films" } as const)[m[1] as "b" | "m" | "f"];
  return cached(`item:${id}`, async () => {
    const [r] = await itunes(`lookup?country=us&id=${m[2]}`);
    return r ? toItem(r, aisle) : null;
  });
}

// ---------------------------------------------------------------------------
// Links: a page from a shop people buy from (Amazon, Spotify, MUBI, ...),
// turned into the same thing in Apple's catalogue so it can be wrapped.
// Apple links match exactly; others give us a title to look up. Only these
// sites are ever fetched.
// ---------------------------------------------------------------------------
const SITES: { host: RegExp; aisle?: Aisle; name: string }[] = [
  { host: /(^|\.)amazon\.[a-z.]+$/, name: "Amazon" },
  { host: /(^|\.)goodreads\.com$/, aisle: "books", name: "Goodreads" },
  { host: /(^|\.)bookshop\.org$/, aisle: "books", name: "Bookshop" },
  { host: /(^|\.)barnesandnoble\.com$/, aisle: "books", name: "Barnes & Noble" },
  { host: /(^|\.)audible\.com$/, aisle: "books", name: "Audible" },
  { host: /^open\.spotify\.com$/, aisle: "music", name: "Spotify" },
  { host: /(^|\.)bandcamp\.com$/, aisle: "music", name: "Bandcamp" },
  { host: /(^|\.)tidal\.com$/, aisle: "music", name: "Tidal" },
  { host: /(^|\.)deezer\.com$/, aisle: "music", name: "Deezer" },
  { host: /(^|\.)discogs\.com$/, aisle: "music", name: "Discogs" },
  { host: /(^|\.)mubi\.com$/, aisle: "films", name: "MUBI" },
  { host: /(^|\.)letterboxd\.com$/, aisle: "films", name: "Letterboxd" },
  { host: /(^|\.)netflix\.com$/, aisle: "films", name: "Netflix" },
  { host: /(^|\.)primevideo\.com$/, aisle: "films", name: "Prime Video" },
  { host: /^tv\.apple\.com$/, aisle: "films", name: "Apple TV" },
];

const decode = (t: string) =>
  t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lrm;|&rlm;|&bull;|&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

// "Watch In the Mood for Love (2000) on MUBI" -> "In the Mood for Love"
function cleanTitle(t: string) {
  return decode(t)
    .replace(/^(watch|listen to|read)\s+/i, "")
    .replace(/^amazon\.[a-z.]+\s*:\s*/i, "")
    .split(/\s+[|•·]\s+|\s+-\s+(?=[^-]*$)|\s+on\s+(mubi|netflix|prime video|apple tv)\b/i)[0]
    .replace(/\s*\((19|20)\d\d\)\s*/g, " ")
    .replace(/\s+(directed by|by)\s+.*$/i, "")
    .replace(/[,:]\s*by\s+.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

// The title hiding in a page's address: /films/in-the-mood-for-love, /Christmas-Tree-Farm-Laurie-Gilmore/dp/…
function slugTitle(u: URL) {
  const parts = u.pathname.split("/").filter(Boolean);
  const dp = parts.findIndex((p) => p === "dp" || p === "gp");
  const slug = dp > 0 ? parts[dp - 1] : (parts.find((p, i) => i > 0 && /[a-z]-[a-z]/i.test(p)) ?? parts.at(-1) ?? "");
  return decodeURIComponent(slug).replace(/^\d+[-.]/, "").replace(/[-_.+]+/g, " ").trim();
}

// An ISBN-10 or ISBN-13 as ISBN-13, or null for anything else (an Amazon ASIN like B00B7NPRY8).
function isbn13(code: string): string | null {
  if (/^97[89]\d{10}$/.test(code)) return code;
  if (!/^\d{9}[\dX]$/i.test(code)) return null;
  const body = `978${code.slice(0, 9)}`;
  const sum = [...body].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

async function fetchPage(url: URL, hops = 1): Promise<string> {
  const res = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(6000),
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "en-US,en" },
  });
  const next = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && next && hops > 0) {
    const to = new URL(next, url);
    // follow a redirect only to the same kind of site (MUBI sends you to your country's page)
    if (to.protocol === "https:" && SITES.some((x) => x.host.test(to.hostname) && x.host.test(url.hostname))) return fetchPage(to, hops - 1);
  }
  if (!res.ok) return "";
  return (await res.text()).slice(0, 600_000);
}

type PageInfo = { title: string; creator?: string; year?: number; art?: string };

// What a page says about itself: schema.org data (Letterboxd, Goodreads, Bandcamp ...),
// MUBI's own film data, then Open Graph tags.
function readInfo(html: string): Omit<PageInfo, "title"> & { title?: string } {
  const meta = (k: string) =>
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)`, "i"))?.[1] ??
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, "i"))?.[1];
  const nameOf = (v: any): string | undefined => (Array.isArray(v) ? v.map(nameOf).filter(Boolean).join(", ") || undefined : typeof v === "string" ? v : v?.name);
  const urlOf = (v: any): string | undefined => (Array.isArray(v) ? urlOf(v[0]) : typeof v === "string" ? v : v?.url);
  const yearOf = (v: unknown) => Number(String(v ?? "").match(/\b(1[89]|20)\d\d\b/)?.[0]) || undefined;

  const out: ReturnType<typeof readInfo> = {};
  // schema.org
  for (const block of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(block[1].replace(/\/\*[\s\S]*?\*\//g, ""));
      const nodes = [data, ...(data["@graph"] ?? [])].flat();
      const n = nodes.find((x: any) => /Movie|Book|MusicAlbum|MusicRecording|CreativeWork/i.test(String(x?.["@type"]))) ?? nodes.find((x: any) => x?.name && x?.image);
      if (!n) continue;
      out.title ??= nameOf(n.name);
      out.creator ??= nameOf(n.director ?? n.author ?? n.byArtist ?? n.creator);
      out.year ??= yearOf(n.dateCreated ?? n.datePublished ?? n.releaseDate ?? n.copyrightYear);
      out.art ??= urlOf(n.image);
    } catch {
      /* not JSON after all */
    }
  }
  // MUBI
  const next = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (next) {
    try {
      const f = JSON.parse(next)?.props?.pageProps?.initFilm;
      if (f?.title) {
        out.title ??= f.title;
        out.creator ??= nameOf(f.directors);
        out.year ??= yearOf(f.year);
        // MUBI's poster beats the landscape still its schema.org data gives
        out.art = f.artworks?.find((a: any) => a.format === "cover_artwork_vertical")?.image_url ?? f.portrait_image ?? out.art;
      }
    } catch {
      /* the page changed shape */
    }
  }
  // Open Graph
  const ogTitle = meta("og:title") ?? meta("twitter:title");
  if (ogTitle) out.year ??= yearOf(ogTitle.match(/\((\d{4})\)/)?.[1]);
  if (meta("twitter:label1") === "Directed by") out.creator ??= meta("twitter:data1");
  out.art ??= meta("og:image") ?? meta("twitter:image");
  if (!out.title && ogTitle) out.title = ogTitle;
  for (const k of ["title", "creator", "art"] as const) if (out[k]) out[k] = decode(out[k]!).trim();
  return out;
}

async function readPage(url: URL, site: (typeof SITES)[number]): Promise<PageInfo> {
  if (site.name === "Spotify") {
    const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url.toString())}`, { signal: AbortSignal.timeout(6000) }).catch(() => null);
    const o = r?.ok ? await r.json() : null;
    if (o?.title) return { title: cleanTitle(o.title), art: o.thumbnail_url };
  } else if (site.name !== "Amazon") {
    const html = await fetchPage(url).catch(() => "");
    const info = readInfo(html);
    if (info.title && !/^(amazon|just a moment|access denied|loading)/i.test(info.title)) return { ...info, title: cleanTitle(info.title) };
  }
  return { title: slugTitle(url) };
}

// A film, book or record known only from the page it was linked from (MUBI has
// plenty Apple doesn't sell). Kept so it can be looked up and wrapped later.
async function linkItem(url: URL, site: (typeof SITES)[number], page: PageInfo): Promise<GiftItem | null> {
  if (!site.aisle || !page.art || !/^https:\/\//.test(page.art)) return null;
  const key = `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  const id = `l-${site.aisle[0]}-${hash}`;
  const item: GiftItem = {
    id,
    aisle: site.aisle,
    title: page.title.slice(0, 200),
    creator: (page.creator ?? "").slice(0, 200),
    year: page.year,
    // served from here: not every site lets a canvas use its pictures, and covers shouldn't break if a site moves them
    art: `/api/art/${id}`,
    aspect: site.aisle === "music" ? 1 : 0.667,
    link: `${url.origin}${url.pathname}`,
    source: site.name,
  };
  await linked().set(item.id, { ...item, artFrom: page.art });
  return item;
}

async function resolveLink(raw: string): Promise<{ site: string; query: string; items: GiftItem[] } | string> {
  let url: URL;
  try {
    url = new URL(raw.match(/https?:\/\/\S+/)?.[0] ?? raw);
  } catch {
    return "That doesn't look like a link.";
  }
  const host = url.hostname.toLowerCase();
  // Apple: the id is in the link
  if (/(^|\.)(books|music|itunes)\.apple\.com$/.test(host)) {
    const path = url.pathname;
    const aisle: Aisle | null = /\/(book|audiobook)\//.test(path) ? "books" : /\/album\//.test(path) ? "music" : /\/movie\//.test(path) ? "films" : null;
    const id = path.match(/\/id(\d+)/)?.[1] ?? path.match(/\/(\d{6,})\/?$/)?.[1];
    if (aisle && id) {
      const item = await lookupItem(`x-${aisle[0]}-${id}`);
      if (item) return { site: "Apple", query: item.title, items: [item] };
    }
  }
  const site = SITES.find((x) => x.host.test(host));
  if (!site || url.protocol !== "https:") return "We can't read links from that site yet. Try searching by name.";
  // A bare Amazon link (/dp/0441172717) has no title in it, and Amazon won't show us the page.
  // A book's code is its ISBN, which Apple can look up; anything else needs the full link.
  if (site.name === "Amazon" && slugTitle(url).match(/^[0-9a-z]{10,13}$/i)) {
    const isbn = isbn13(slugTitle(url));
    const [r] = isbn ? await itunes(`lookup?country=us&isbn=${isbn}`).catch(() => []) : [];
    const item = r ? await toItem(r, "books") : null;
    if (item) return { site: site.name, query: item.title, items: [item] };
    return "That Amazon link doesn't say what it is. Copy the full link from the page, or search by name.";
  }
  const page = await cached(`page:${url.origin}${url.pathname}`, () => readPage(url, site));
  const query = page.title;
  if (query.length < 2) return "We couldn't tell what that link is. Try searching by name.";
  const aisles = site.aisle ? [site.aisle] : (["books", "films", "music"] as Aisle[]);
  const [found, own] = await Promise.all([
    Promise.all(aisles.map(async (a) => rank(await search(a, query).catch(() => []), query))),
    linkItem(url, site, page).catch((err) => (console.error("[link item]", err), null)),
  ]);
  // best match from each aisle first, then the rest
  let items = [...found.map((f) => f[0]), ...found.flatMap((f) => f.slice(1))].filter(Boolean);
  // Apple's version if it's the same thing (same title, same year, same maker), otherwise what the page says
  const same = (a: GiftItem) =>
    norm(a.title) === norm(query) && (!page.year || !a.year || Math.abs(a.year - page.year) <= 1) && (!page.creator || !a.creator || norm(a.creator) === norm(page.creator));
  if (own && !(items[0] && same(items[0]))) items = [own, ...items];
  return { site: site.name, query, items: items.slice(0, 6) };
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
    .replace(/\s*\((19|20)\d\d\)$/, "")
    .trim();
const isChristmas = (e: any) => XMAS.test(e["im:name"]?.label ?? "") || /holiday|christmas/i.test(e.category?.attributes?.label ?? "");

const chartItem = (e: any, aisle: Aisle) =>
  makeItem(aisle, {
    appleId: e.id?.attributes?.["im:id"],
    title: e["im:name"]?.label,
    creator: e["im:artist"]?.label,
    releaseDate: e["im:releaseDate"]?.label,
    genre: e.category?.attributes?.label,
    artUrl: e["im:image"]?.at(-1)?.label,
    link: (Array.isArray(e.link) ? e.link[0] : e.link)?.attributes?.href,
  });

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
// Storage: Netlify Blobs in production, in memory for plain local dev.
// ---------------------------------------------------------------------------
type Store<T> = { get(id: string): Promise<T | null>; set(id: string, value: T): Promise<void> };
function makeStore<T>(name: string, warn = false): () => Store<T> {
  const memory = new Map<string, T>();
  let store: Store<T> | null = null;
  return () => {
    if (store) return store;
    try {
      const blobs = getStore({ name, consistency: "strong" });
      store = {
        get: async (id) => (await blobs.get(id, { type: "json" })) as T | null,
        set: async (id, value) => {
          await blobs.setJSON(id, value);
        },
      };
    } catch {
      if (warn) console.warn(`[${name}] Netlify Blobs not configured, using in-memory store`);
      store = {
        get: async (id) => memory.get(id) ?? null,
        set: async (id, value) => {
          memory.set(id, value);
        },
      };
    }
    return store;
  };
}

const gifts = makeStore<Gift>("gifts", true);
// Things wrapped from a link to a page, not Apple's catalogue (see linkItem).
const linked = makeStore<GiftItem & { artFrom: string }>("linked-items");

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

app.get("/api/link", async (c) => {
  const url = clip(c.req.query("url"), 600);
  try {
    const r = await resolveLink(url);
    if (typeof r === "string") return c.json({ error: r }, 400);
    c.header("Cache-Control", "public, max-age=3600");
    return c.json(r);
  } catch (err) {
    console.error("[link]", err);
    return c.json({ error: "We couldn't read that link. Try searching by name." }, 502);
  }
});

// The cover of a linked item, fetched from where the page had it. Only for items we've stored, so it's no open proxy.
app.get("/api/art/:id", async (c) => {
  const id = c.req.param("id");
  const found = /^l-[bmf]-[a-f0-9]{16}$/.test(id) ? await linked().get(id) : null;
  if (!found) return c.json({ error: "Not found" }, 404);
  try {
    const res = await fetch(found.artFrom, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (compatible; apollo-gift-shop/1.0)" } });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return c.json({ error: "No cover" }, 502);
    return new Response(res.body, { headers: { "content-type": type, "cache-control": "public, max-age=604800, immutable", "access-control-allow-origin": "*" } });
  } catch (err) {
    console.error("[art]", err);
    return c.json({ error: "No cover" }, 502);
  }
});

// Each answer from Otto is a paid Claude call, so he answers a shopper at most 30 times in 10 minutes and the shop
// at most OTTO_DAILY_LIMIT times a day (default 800). Past either, the shelves answer instead: same reply, no cost.
const OTTO_PER_VISITOR = 30;
const OTTO_WINDOW_MS = 10 * 60_000;
const OTTO_DAILY = Number(process.env.OTTO_DAILY_LIMIT) || 800;
const ottoVisitors = new Map<string, number[]>();
const ottoDays = makeStore<{ count: number }>("otto-days");
async function ottoMayAnswer(ip: string): Promise<boolean> {
  const now = Date.now();
  const recent = (ottoVisitors.get(ip) ?? []).filter((t) => now - t < OTTO_WINDOW_MS);
  if (recent.length >= OTTO_PER_VISITOR) return false;
  recent.push(now);
  ottoVisitors.set(ip, recent);
  if (ottoVisitors.size > 5000) ottoVisitors.clear();
  try {
    const day = new Date().toISOString().slice(0, 10);
    const used = (await ottoDays().get(day))?.count ?? 0;
    if (used >= OTTO_DAILY) return false;
    await ottoDays().set(day, { count: used + 1 });
  } catch (err) {
    console.error("[otto-days]", err);
  }
  return true;
}

// The clerk: a short chat about who it's for, answered with picks from our shelves.
app.post("/api/clerk", async (c) => {
  const body = await c.req.json().catch(() => null);
  const turns: ClerkTurn[] = (Array.isArray(body?.turns) ? body.turns : [])
    .slice(-12)
    .map((t: any) => ({ role: t?.role === "clerk" ? "clerk" : "user", text: clip(t?.text, 600) }))
    .filter((t: ClerkTurn) => t.text);
  if (!turns.length || turns[0].role !== "user" || turns.at(-1)!.role !== "user") return c.json({ error: "Tell the clerk about them first." }, 400);
  try {
    return c.json(await askClerk(turns, { claude: canAskClaude() && (await ottoMayAnswer(c.req.header("x-nf-client-connection-ip") || "local")) }));
  } catch (err) {
    console.error("[clerk route]", err);
    return c.json({ error: "The clerk's busy. Try again in a minute." }, 502);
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
const PAGE_ROUTE = /^\/(?:(?:g|item|wrap|sent)\/[\w-]{1,40}|books|records|films|find|trending)\/?$/;
app.get("*", (c) => {
  const url = new URL(c.req.url);
  if (!PAGE_ROUTE.test(url.pathname)) return c.json({ error: "Not found" }, 404);
  const q = new URLSearchParams(url.search);
  q.set("go", url.pathname);
  return c.redirect(`/?${q}`, 302);
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
