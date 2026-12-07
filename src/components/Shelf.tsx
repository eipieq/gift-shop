import { art, itemsOn, type Item, type Shelf as ShelfT } from "../catalogue.ts";
import { onLink } from "../router.ts";
import type { GiftItem } from "../types.ts";

type Thing = Pick<Item, "id" | "aisle" | "title" | "creator" | "art" | "aspect"> & { note?: string; year?: number };

// A book, record or film as it stands on the shelf.
export function Thing({ item, size = 210, lazy = true }: { item: Thing; size?: number; lazy?: boolean }) {
  const a = item.aisle === "music" ? 1 : item.aisle === "films" ? 0.7 : Math.max(0.55, Math.min(1.45, item.aspect));
  const h = item.aisle === "music" ? size * 0.92 : a > 1 ? size * 0.72 : size;
  const w = h * a;
  return (
    <span className={`thing thing--${item.aisle}`} style={{ width: w, height: h }}>
      {item.aisle === "music" && <span className="thing__vinyl" aria-hidden="true" />}
      <span className="thing__face">
        <img src={art(item, 400)} alt="" loading={lazy ? "lazy" : "eager"} decoding="async" />
      </span>
    </span>
  );
}

export function ShelfItem({ item, showNote = true }: { item: Thing; showNote?: boolean }) {
  return (
    <a className="shelf-item" href={`/item/${item.id}`} onClick={onLink}>
      <span className="shelf-item__stand">
        <Thing item={item} />
      </span>
      <span className="shelf-item__ledge" aria-hidden="true" />
      <span className="shelf-item__title">{item.title}</span>
      <span className="shelf-item__by">
        {item.creator}
        {item.year ? ` · ${item.year}` : ""}
      </span>
      {showNote && item.note && <span className="shelf-item__note">{item.note}</span>}
    </a>
  );
}

export default function Shelf({ shelf, items, label }: { shelf?: ShelfT; items?: (Item | GiftItem)[]; label?: { title: string; blurb: string } }) {
  const list = (items ?? (shelf ? itemsOn(shelf) : [])) as Thing[];
  const title = label?.title ?? shelf?.title ?? "";
  const blurb = label?.blurb ?? shelf?.blurb ?? "";
  return (
    <section className="shelf" aria-label={title}>
      <header className="shelf__head">
        <h3 className="shelf__label">{title}</h3>
        <p className="shelf__blurb">{blurb}</p>
      </header>
      <div className="shelf__track">
        {list.map((item) => (
          <ShelfItem key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
