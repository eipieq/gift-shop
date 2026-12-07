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
export const aisleName = (a: Aisle) => AISLES.find((x) => x.id === a)!.name;

export const shelvesFor = (aisle: Aisle) => SHELVES.filter((s) => s.aisle === aisle);
export const itemsOn = (shelf: Shelf) => shelf.items.map((id) => ITEMS[id]).filter(Boolean);

export const art = (item: Pick<Item, "art">, px: number) => item.art.replaceAll("{n}", String(Math.round(px)));

export function whereToGet(item: Pick<Item, "aisle" | "title" | "creator" | "link">): { label: string; href: string }[] {
  const q = encodeURIComponent(`${item.title} ${item.creator}`);
  if (item.aisle === "books")
    return [
      { label: "Find it at a bookshop", href: `https://bookshop.org/search?keywords=${q}` },
      ...(item.link ? [{ label: "Apple Books", href: item.link }] : []),
    ];
  if (item.aisle === "music")
    return [
      ...(item.link ? [{ label: "Listen on Apple Music", href: item.link }] : []),
      { label: "Find the record", href: `https://www.discogs.com/search/?q=${q}&type=release` },
    ];
  return [
    ...(item.link ? [{ label: "Watch on Apple TV", href: item.link }] : []),
    { label: "Where to watch", href: `https://www.justwatch.com/us/search?q=${encodeURIComponent(item.title)}` },
  ];
}
