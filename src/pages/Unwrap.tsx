import { useEffect, useState } from "react";
import WrappedGift from "../components/WrappedGift.tsx";
import { getGift, markOpened } from "../api.ts";
import type { Gift } from "../types.ts";

const WHERE: Record<Gift["item"]["aisle"], string> = {
  books: "Find the book",
  records: "Listen to the album",
  films: "Watch the film, free",
};

export default function Unwrap({ id, onShop }: { id: string; onShop: () => void }) {
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState("");
  const [state, setState] = useState<"wrapped" | "opening" | "open">("wrapped");

  useEffect(() => {
    getGift(id).then(setGift, (e) => setError(e.message));
  }, [id]);

  function open() {
    if (state !== "wrapped" || !gift) return;
    setState("opening");
    markOpened(gift.id).catch(() => {});
    setTimeout(() => setState("open"), 1400);
  }

  if (error)
    return (
      <main className="unwrap">
        <p className="unwrap__msg">{error}</p>
        <button className="primary" onClick={onShop}>Visit the shop</button>
      </main>
    );
  if (!gift) return <main className="unwrap"><p className="unwrap__msg">Fetching your gift…</p></main>;

  const { item, tag } = gift;
  return (
    <main className="unwrap">
      <header className="unwrap__head">
        <p className="eyebrow">Spine &amp; Groove</p>
        <h1>{tag.to ? `${tag.to}, a gift for you` : "A gift for you"}</h1>
        {tag.from && <p className="lede">from {tag.from}</p>}
      </header>

      <button className="unwrap__stage" onClick={open} disabled={state !== "wrapped"} aria-label="Unwrap your gift">
        <WrappedGift aisle={item.aisle} paper={gift.wrap.paper} bow={gift.wrap.bow} state={state}>
          {item.cover ? <img src={item.cover} alt="" /> : <span className="product__blank">{item.title}</span>}
        </WrappedGift>
      </button>
      {state === "wrapped" && <p className="unwrap__hint">Tap the gift to pull the ribbon</p>}

      {state === "open" && (
        <section className="reveal">
          <h2>{item.title}</h2>
          <p className="reveal__by">
            {item.creator}
            {item.year ? ` · ${item.year}` : ""}
          </p>
          {tag.note && <p className="reveal__note handwriting">“{tag.note}”</p>}
          <div className="reveal__actions">
            {item.url && (
              <a className="primary" href={item.url} target="_blank" rel="noreferrer">
                {WHERE[item.aisle]} ↗
              </a>
            )}
            <button className="ghost" onClick={onShop}>Wrap one back</button>
          </div>
        </section>
      )}
    </main>
  );
}
