import data from "./data/catalogue.json";
import type { Medium } from "./wrap/parcel.ts";

export type Aisle = Medium;
export type Item = {
  id: string;
  aisle: Aisle;
  title: string;
  creator: string;
  year: number;
  note: string;
  genre?: string;
  appleId?: string;
  art: string;
  aspect: number;
  link?: string;
};
export type Shelf = { id: string; aisle: Aisle; title: string; blurb: string; items: string[] };

export const SHELVES = data.shelves as Shelf[];
export const ITEMS = data.items as Record<string, Item>;

export const AISLES: { id: Aisle; name: string; one: string; blurb: string }[] = [
  { id: "books", name: "Books", one: "book", blurb: "Novels, picture books and a few true stories." },
  { id: "music", name: "Records", one: "record", blurb: "Christmas records, this year's best and the classics." },
  { id: "films", name: "Films", one: "film", blurb: "Christmas films, family nights and new releases." },
];
export const aisleOf = (a: Aisle) => AISLES.find((x) => x.id === a)!;
export const aislePath = (a: Aisle) => `/${a === "music" ? "records" : a}`;

export const shelvesFor = (aisle: Aisle) => SHELVES.filter((s) => s.aisle === aisle);
export const itemsOn = (shelf: Shelf) => shelf.items.map((id) => ITEMS[id]).filter(Boolean);

export const art = (item: Pick<Item, "art">, px: number) => item.art.replaceAll("{n}", String(Math.round(px)));

export function whereToGet(item: Pick<Item, "aisle" | "title" | "creator" | "link"> & { source?: string }): { label: string; href: string }[] {
  const q = encodeURIComponent(`${item.title} ${item.creator}`);
  const find =
    item.aisle === "books"
      ? { label: "Find it at a bookshop", href: `https://bookshop.org/search?keywords=${q}` }
      : item.aisle === "music"
        ? { label: "Find the record", href: `https://www.discogs.com/search/?q=${q}&type=release` }
        : { label: "Where to watch", href: `https://www.justwatch.com/us/search?q=${encodeURIComponent(item.title)}` };
  // linked from another site: send them back there first
  if (item.source && item.link) {
    const verb = item.aisle === "films" ? "Watch" : item.aisle === "music" ? "Listen" : "See it";
    return [{ label: `${verb} on ${item.source}`, href: item.link }, find];
  }
  const appleLabel = item.aisle === "books" ? "Apple Books" : item.aisle === "music" ? "Listen on Apple Music" : "Watch on Apple TV";
  const apple = item.link ? [{ label: appleLabel, href: item.link }] : [];
  return item.aisle === "books" ? [find, ...apple] : [...apple, find];
}
