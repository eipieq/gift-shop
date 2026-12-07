// Resolve the hand-picked shelves (catalogue/shelves.ts) into src/data/catalogue.json:
// an Apple id, cover art, cover proportions and a link for every title.
//
//   npm run shelve            resolve anything new, keep what's already pinned
//   npm run shelve -- --fresh  search everything again
//
// Books and albums come from the iTunes Search API. Films can't be searched there
// any more, so their ids come from the iTunes film charts and from Wikidata, and
// are then looked up. Chosen ids are pinned in the output file, so re-runs only
// search for titles that are new or changed.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { SHELVES, type Aisle, type SourceItem } from "../catalogue/shelves.ts";

const OUT = new URL("../src/data/catalogue.json", import.meta.url);
const CACHE = new URL("./.search-cache.json", import.meta.url);
const REVIEW = process.env.REVIEW_HTML; // optional contact sheet for checking covers by eye
const FRESH = process.argv.includes("--fresh");

export type CatalogueItem = {
  id: string;
  aisle: Aisle;
  title: string;
  creator: string;
  year: number;
  note: string;
  genre?: string;
  appleId: string;
  art: string; // cover url with {n} for the bounding size in px, e.g. art.replaceAll("{n}", "600")
  aspect: number; // cover width / height
  link: string;
};
export type Catalogue = {
  shelves: { id: string; aisle: Aisle; title: string; blurb: string; items: string[] }[];
  items: Record<string, CatalogueItem>;
};

// ------------------------------------------------------------------ helpers
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const norm = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, "") // (Deluxe Edition), [2022 Mix]
    .replace(/\s+-\s+(ep|single)$/i, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/^the /, "")
    .replace(/\s+/g, " ")
    .trim();
const mainTitle = (s: string) => norm(s.split(/:\s/)[0]);
const slug = (aisle: Aisle, t: string) => `${aisle[0]}-${norm(t).replace(/ /g, "-")}`;
const surname = (c: string) => norm(c.split(/&| and |,/)[0]).split(" ").pop() ?? "";

let lastSearch = 0;
async function itunes(path: string): Promise<any[]> {
  // The Search API allows about 20 calls a minute.
  const wait = 3200 - (Date.now() - lastSearch);
  if (wait > 0) await sleep(wait);
  lastSearch = Date.now();
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://itunes.apple.com/${path}`);
    if (res.status === 403 || res.status === 429) {
      console.warn(`  rate limited, waiting…`);
      await sleep(30_000);
      continue;
    }
    if (!res.ok) throw new Error(`iTunes ${res.status} for ${path}`);
    return (await res.json()).results ?? [];
  }
  throw new Error(`iTunes kept refusing ${path}`);
}

async function lookup(ids: string[]): Promise<Map<string, any>> {
  const found = new Map<string, any>();
  for (let i = 0; i < ids.length; i += 150) {
    const batch = ids.slice(i, i + 150);
    for (const r of await itunes(`lookup?country=us&id=${batch.join(",")}`)) {
      found.set(String(r.collectionId && r.wrapperType === "collection" ? r.collectionId : r.trackId), r);
    }
  }
  return found;
}

const artTemplate = (url: string) => url.replace(/\/\d+x\d+bb\.\w+$/, "/{n}x{n}bb.jpg");
const cleanLink = (url?: string) => url?.replace(/\?.*$/, "") ?? "";

// Width and height from a JPEG's start-of-frame marker.
function jpegSize(buf: Uint8Array): { w: number; h: number } | null {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = (buf[i + 2] << 8) | buf[i + 3];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { h: (buf[i + 5] << 8) | buf[i + 6], w: (buf[i + 7] << 8) | buf[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}
async function measure(art: string, fallback: number): Promise<number> {
  const url = art.replaceAll("{n}", "600");
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  cover ${res.status}: ${url}`);
    return fallback;
  }
  const size = jpegSize(new Uint8Array(await res.arrayBuffer()));
  return size ? Math.round((size.w / size.h) * 1000) / 1000 : fallback;
}

// ------------------------------------------------------------------ books and albums
const JUNK =
  /summary|study guide|supersummary|analysis|workbook|conversation starters|trivia|unofficial|sparknotes|cliffsnotes|quiz|lesson plan|book club kit|coloring|karaoke|tribute|lullaby|8-bit|instrumental|in the style of|made famous|cover version|piano version|relaxing/i;

function scoreBook(r: any, it: SourceItem) {
  const name = r.trackName ?? "";
  if (JUNK.test(name) || JUNK.test(r.artistName ?? "")) return -1;
  const t = norm(it.t), n = norm(name), m = mainTitle(name);
  let s = 0;
  if (n === t || m === t) s += 10;
  else if (m.startsWith(t) || t.startsWith(m)) s += 5;
  else if (n.includes(t)) s += 2;
  else return -1;
  if (norm(r.artistName ?? "").includes(surname(it.c))) s += 8;
  else return -1;
  s += Math.min(4, Math.log10((r.userRatingCount ?? 0) + 1));
  if (/illustrated|annotated|collection|box set|boxed set|books 1/i.test(name) && !/illustrated|collection/i.test(it.t)) s -= 3;
  return s;
}

function scoreAlbum(r: any, it: SourceItem) {
  const name = r.collectionName ?? "";
  if (JUNK.test(name) || JUNK.test(r.artistName ?? "")) return -1;
  const t = norm(it.t), n = norm(name);
  let s = 0;
  if (n === t) s += 10;
  else if (n.startsWith(t)) s += 4;
  else return -1;
  const a = norm(r.artistName ?? ""), c = norm(it.c);
  if (a === c) s += 10;
  else if (a.includes(c) || c.includes(a)) s += 7;
  else return -1;
  if (/live|demo|acoustic|- single|- ep/i.test(name) && !/live/i.test(it.t)) s -= 6;
  if (/deluxe|anniversary|expanded|edition|remaster/i.test(name)) s -= 1;
  if ((r.trackCount ?? 0) < 5) s -= 4;
  return s;
}

async function searchBest(it: SourceItem, aisle: "books" | "music") {
  const media = aisle === "books" ? "media=ebook&entity=ebook" : "media=music&entity=album";
  const score = aisle === "books" ? scoreBook : scoreAlbum;
  // Title with creator first; then the title alone, which finds things the
  // combined search ranks out of the top 25.
  const terms = [`${it.t} ${it.c} ${it.q ?? ""}`.trim(), `${it.t} ${it.q ?? ""}`.trim()];
  for (const term of terms) {
    const results = await itunes(`search?country=us&limit=25&${media}&term=${encodeURIComponent(term)}`);
    const ranked = results.map((r) => ({ r, s: score(r, it) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (ranked[0]) return ranked[0].r;
  }
  return null;
}

// ------------------------------------------------------------------ films
const FILM_GENRES = ["", "4420", "4410", "4403", "4404", "4406", "4412", "4401", "4409", "4413", "4402", "4411"];

async function filmCandidates(items: SourceItem[]): Promise<Map<string, Set<string>>> {
  const want = new Map(items.map((it) => [norm(it.t), new Set<string>()]));
  const add = (title: string, id: string) => want.get(norm(title))?.add(id);

  for (const g of FILM_GENRES) {
    const url = `https://itunes.apple.com/us/rss/topmovies/limit=100${g ? `/genre=${g}` : ""}/json`;
    const data = await fetch(url).then((r) => r.json()).catch(() => null);
    for (const e of data?.feed?.entry ?? []) {
      const name = String(e["im:name"]?.label ?? "").replace(/\s*\(\d{4}\)$/, "");
      add(name, e.id?.attributes?.["im:id"]);
    }
  }

  const labels = items.map((it) => `"${it.t.replace(/"/g, '\\"')}"@en`).join(" ");
  const sparql = `SELECT DISTINCT ?title ?itunes WHERE {
    VALUES ?title { ${labels} }
    ?film rdfs:label ?title ; wdt:P31/wdt:P279* wd:Q11424 ; wdt:P6398 ?itunes .
  }`;
  const res = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(sparql)}`, {
    headers: { Accept: "application/sparql-results+json", "User-Agent": "apollo-gift-shop-catalogue/1.0" },
  });
  if (res.ok) {
    for (const b of (await res.json()).results.bindings) add(b.title.value, b.itunes.value);
  } else {
    console.warn(`  wikidata ${res.status}, using the charts only`);
  }
  return want;
}

function scoreFilm(r: any, it: SourceItem) {
  if (r.kind !== "feature-movie") return -1;
  const t = norm(it.t), n = norm(String(r.trackName ?? "").replace(/\s*\(\d{4}\)$/, ""));
  if (n !== t && mainTitle(r.trackName ?? "") !== t) return -1;
  const year = Number(String(r.releaseDate ?? "").slice(0, 4));
  if (Math.abs(year - it.y) > 1) return -1;
  let s = 10 - Math.abs(year - it.y);
  if (norm(r.artistName ?? "").includes(surname(it.c))) s += 5;
  return s;
}

// ------------------------------------------------------------------ main
type Pinned = Record<string, { appleId: string; art: string; aspect: number }>;

async function main() {
  let previous: Catalogue | null = null;
  if (!FRESH) previous = JSON.parse(await readFile(OUT, "utf8").catch(() => "null"));
  const pinned: Pinned = {};
  for (const it of Object.values(previous?.items ?? {})) pinned[`${it.aisle}|${it.title}|${it.creator}`] = it;

  const all = SHELVES.flatMap((sh) => sh.items.map((it) => ({ aisle: sh.aisle, it })));
  const chosen = new Map<string, any>(); // key -> iTunes result
  const key = (aisle: Aisle, it: SourceItem) => `${aisle}|${it.t}|${it.c}`;

  // 1. Re-use pinned and explicit ids.
  const known = all
    .map(({ aisle, it }) => ({ k: key(aisle, it), id: it.id ?? pinned[key(aisle, it)]?.appleId }))
    .filter((x) => x.id);
  if (known.length) {
    console.log(`looking up ${known.length} pinned titles`);
    const found = await lookup(known.map((x) => x.id!));
    for (const x of known) if (found.has(x.id!)) chosen.set(x.k, found.get(x.id!));
  }

  // 2. Films: candidate ids from charts and Wikidata, then look them up.
  const films = all.filter((x) => x.aisle === "films" && !chosen.has(key(x.aisle, x.it)));
  if (films.length) {
    console.log(`finding ${films.length} films`);
    const cands = await filmCandidates(films.map((x) => x.it));
    const ids = [...new Set([...cands.values()].flatMap((s) => [...s]))];
    const found = await lookup(ids);
    for (const { aisle, it } of films) {
      const options = [...(cands.get(norm(it.t)) ?? [])].map((id) => found.get(id)).filter(Boolean);
      const best = options.map((r) => ({ r, s: scoreFilm(r, it) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)[0];
      if (best) chosen.set(key(aisle, it), best.r);
    }
  }

  // 3. Books and albums: search. Results are cached between runs (not committed),
  // so fixing one title doesn't mean waiting on the rate limit for all of them.
  const cache: Record<string, any> = FRESH ? {} : JSON.parse(await readFile(CACHE, "utf8").catch(() => "{}"));
  for (const { aisle, it } of all) {
    const k = key(aisle, it);
    if (aisle === "films" || chosen.has(k)) continue;
    if (cache[k]) {
      chosen.set(k, cache[k]);
      continue;
    }
    process.stdout.write(`searching ${aisle}: ${it.t} … `);
    const r = await searchBest(it, aisle);
    console.log(r ? `${r.trackName ?? r.collectionName} (${r.artistName})` : "NOT FOUND");
    if (r) {
      chosen.set(k, r);
      cache[k] = r;
      await writeFile(CACHE, JSON.stringify(cache));
    }
  }

  // 4. Build the catalogue.
  const out: Catalogue = { shelves: [], items: {} };
  const missing: string[] = [];
  for (const sh of SHELVES) {
    const ids: string[] = [];
    for (const it of sh.items) {
      const k = key(sh.aisle, it);
      const r = chosen.get(k);
      if (!r) {
        missing.push(k);
        continue;
      }
      const id = slug(sh.aisle, it.t);
      const appleId = String(sh.aisle === "music" ? r.collectionId : r.trackId);
      const art = artTemplate(r.artworkUrl100 ?? r.artworkUrl60);
      const prev = pinned[k];
      const aspect =
        sh.aisle === "music" ? 1 : prev && prev.art === art ? prev.aspect : await measure(art, sh.aisle === "films" ? 0.667 : 0.66);
      out.items[id] = {
        id,
        aisle: sh.aisle,
        title: it.t,
        creator: it.c,
        year: it.y,
        note: it.n,
        genre: r.primaryGenreName ?? r.genres?.find((g: string) => g !== "Books" && g !== "Music"),
        appleId,
        art,
        aspect,
        link: cleanLink(r.collectionViewUrl ?? r.trackViewUrl),
      };
      ids.push(id);
    }
    out.shelves.push({ id: sh.id, aisle: sh.aisle, title: sh.title, blurb: sh.blurb, items: ids });
  }

  await mkdir(new URL("../src/data/", import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`\nwrote ${Object.keys(out.items).length} titles on ${out.shelves.length} shelves`);
  if (missing.length) console.log(`not found (${missing.length}):\n  ${missing.join("\n  ")}`);

  if (REVIEW) {
    const cards = Object.values(out.items)
      .map(
        (i) => `<figure><img src="${i.art.replaceAll("{n}", "300")}" style="aspect-ratio:${i.aspect}"><figcaption><b>${i.title}</b><br>${i.creator} · ${i.year}<br><small>${i.aisle} · ${i.genre ?? ""}</small></figcaption></figure>`,
      )
      .join("");
    await writeFile(
      REVIEW,
      `<!doctype html><meta charset=utf-8><style>body{font:12px Arial;margin:16px;display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}figure{margin:0;width:120px}img{width:120px;height:auto;display:block;background:#eee}</style>${cards}`,
    );
    console.log(`contact sheet: ${REVIEW}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
