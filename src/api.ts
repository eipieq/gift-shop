import type { Aisle, Gift, Item } from "./types.ts";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Something went wrong (${res.status})`);
  return data as T;
}

export const searchAisle = (aisle: Aisle, q = "") =>
  call<{ items: Item[] }>(`/api/search?aisle=${aisle}&q=${encodeURIComponent(q)}`).then((r) => r.items);

export type NewGift = Pick<Gift, "item" | "wrap" | "tag">;
export const createGift = (gift: NewGift) =>
  call<{ id: string }>("/api/gifts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(gift),
  });

export const getGift = (id: string) => call<Gift>(`/api/gifts/${encodeURIComponent(id)}`);
export const markOpened = (id: string) => call<{ openedAt: string }>(`/api/gifts/${encodeURIComponent(id)}/open`, { method: "POST" });
