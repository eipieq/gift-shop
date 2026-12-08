import type { Aisle, Gift, GiftItem, Verdict } from "./types.ts";
import type { Design } from "./wrap/parcel.ts";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Something went wrong (${res.status})`);
  return data as T;
}

export const searchStockroom = (aisle: Aisle, q: string) =>
  call<{ items: GiftItem[] }>(`/api/search?aisle=${aisle}&q=${encodeURIComponent(q)}`).then((r) => r.items);

export type Chart = Record<Aisle, GiftItem[]>;
export const getCharts = () => call<{ updated: string; trending: Chart; christmas: Chart }>("/api/charts");

export const resolveLink = (url: string) =>
  call<{ site: string; query: string; items: GiftItem[] }>(`/api/link?url=${encodeURIComponent(url)}`);

export async function searchEverywhere(q: string): Promise<Record<Aisle, GiftItem[]>> {
  const [books, music, films] = await Promise.all((["books", "music", "films"] as Aisle[]).map((a) => searchStockroom(a, q).catch(() => [])));
  return { books, music, films };
}

export const getItem = (id: string) => call<GiftItem>(`/api/item/${encodeURIComponent(id)}`);

export const createGift = (g: { item: { id: string }; design: Design; tag: { to: string; from: string; note: string } }) =>
  call<{ id: string }>("/api/gifts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      item: g.item,
      design: { paper: g.design.paper, ribbon: g.design.ribbon, tie: g.design.tie, stickers: g.design.stickers, seed: g.design.seed },
      tag: g.tag,
    }),
  });

export const getGift = (id: string) => call<Gift>(`/api/gifts/${encodeURIComponent(id)}`);
export const markOpened = (id: string) => call<{ openedAt: string }>(`/api/gifts/${encodeURIComponent(id)}/open`, { method: "POST" });
export const sendVerdict = (id: string, pick: Verdict) =>
  call<{ verdict: NonNullable<Gift["verdict"]> }>(`/api/gifts/${encodeURIComponent(id)}/verdict`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pick }),
  });
