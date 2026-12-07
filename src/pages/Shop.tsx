import { useEffect, useState } from "react";
import { searchAisle } from "../api.ts";
import type { Aisle, Item } from "../types.ts";

const AISLES: { id: Aisle; name: string; blurb: string; placeholder: string }[] = [
  { id: "books", name: "Books", blurb: "Novels, poetry, the one they keep meaning to read.", placeholder: "Search books, authors…" },
  { id: "records", name: "Records", blurb: "Albums for long drives and snowy nights.", placeholder: "Search albums, artists…" },
  { id: "films", name: "Films", blurb: "Public-domain classics they can watch tonight, free.", placeholder: "Search classic films…" },
];

export default function Shop({ onPick }: { onPick: (item: Item) => void }) {
  const [aisle, setAisle] = useState<Aisle>("books");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setStatus("loading");
    searchAisle(aisle, submitted)
      .then((r) => live && (setItems(r), setStatus("ready")))
      .catch((e) => live && (setError(e.message), setStatus("error")));
    return () => {
      live = false;
    };
  }, [aisle, submitted]);

  const current = AISLES.find((a) => a.id === aisle)!;

  return (
    <main className="shop">
      <header className="shop__sign">
        <p className="eyebrow">Books · Records · Films</p>
        <h1>
          Spine <i>&amp;</i> Groove
        </h1>
        <p className="lede">Pick something for a friend. We'll wrap it by hand and give you a link they can unwrap.</p>
      </header>

      <nav className="aisles" aria-label="Aisles">
        {AISLES.map((a) => (
          <button
            key={a.id}
            className={`aisle-tab ${a.id === aisle ? "is-on" : ""}`}
            onClick={() => {
              setAisle(a.id);
              setQuery("");
              setSubmitted("");
            }}
          >
            <span className="aisle-tab__name">{a.name}</span>
            <span className="aisle-tab__blurb">{a.blurb}</span>
          </button>
        ))}
      </nav>

      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query.trim());
        }}
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={current.placeholder}
          aria-label={current.placeholder}
        />
        <button type="submit">Search</button>
      </form>

      <section className="shelf" aria-live="polite">
        {status === "loading" && <p className="shelf__note">Looking through the {current.name.toLowerCase()}…</p>}
        {status === "error" && <p className="shelf__note">{error}</p>}
        {status === "ready" && items.length === 0 && <p className="shelf__note">Nothing on this shelf. Try another search.</p>}
        {status === "ready" && (
          <ul className="shelf__grid">
            {items.map((item) => (
              <li key={item.id}>
                <button className={`product product--${item.aisle}`} onClick={() => onPick(item)}>
                  <span className="product__cover">
                    {item.cover ? <img src={item.cover} alt="" loading="lazy" /> : <span className="product__blank">{item.title}</span>}
                  </span>
                  <span className="product__title">{item.title}</span>
                  <span className="product__creator">
                    {item.creator}
                    {item.year ? ` · ${item.year}` : ""}
                  </span>
                  <span className="product__cta">Wrap this</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
