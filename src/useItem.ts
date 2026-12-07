import { useEffect, useState } from "react";
import { ITEMS, SHELVES, type Item } from "./catalogue.ts";
import { getItem } from "./api.ts";
import type { GiftItem } from "./types.ts";

// Things from the stockroom (not on our shelves) are remembered for the session,
// so going from search to item to counter doesn't fetch them again.
const stockroom = new Map<string, GiftItem>();
export const remember = (items: GiftItem[]) => items.forEach((i) => stockroom.set(i.id, i));

export type AnyItem = Item | GiftItem;

export function useItem(id: string) {
  const known = ITEMS[id] ?? stockroom.get(id) ?? null;
  const [item, setItem] = useState<AnyItem | null>(known);
  const [error, setError] = useState("");
  useEffect(() => {
    if (known) {
      setItem(known);
      return;
    }
    let live = true;
    setItem(null);
    getItem(id).then(
      (it) => {
        if (!live) return;
        stockroom.set(id, it);
        setItem(it);
      },
      (e) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [id, known]);
  return { item, error };
}

export const shelfOf = (id: string) => SHELVES.find((s) => s.items.includes(id));
