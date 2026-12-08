import { Fragment, useEffect, useState } from "react";
import TopBar from "../components/TopBar.tsx";
import Shelf, { Thing } from "../components/Shelf.tsx";
import ParcelView from "../components/ParcelView.tsx";
import { AISLES, ITEMS, SHELVES, aisleName, itemsOn, shelvesFor, whereToGet, type Aisle } from "../catalogue.ts";
import { onLink } from "../router.ts";
import { searchStockroom } from "../api.ts";
import { remember, shelfOf, useItem } from "../useItem.ts";
import type { Design } from "../wrap/parcel.ts";
import type { GiftItem } from "../types.ts";

const AISLE_PATHS: Record<string, Aisle> = { books: "books", records: "music", films: "films" };
export const aislePath = (a: Aisle) => `/${a === "music" ? "records" : a}`;

export default function Shop({ path }: { path: string }) {
  const item = path.match(/^\/item\/([\w-]+)/);
  if (item) return <ItemPage id={item[1]} />;
  const aisle = AISLE_PATHS[path.replace(/^\/|\/$/g, "")];
  if (aisle) return <AislePage aisle={aisle} />;
  return <Home />;
}

// ---------------------------------------------------------------- the shop front
const WINDOW: { id: string; caption: string; design: Design }[] = [
  {
    id: "b-small-things-like-these",
    caption: "a book for the reader",
    design: { paper: "apollo", ribbon: "cranberry", tie: "none", stickers: [{ id: "star", x: 0.8, y: 0.15, r: 14 }], to: "the reader", from: "", seed: 3 },
  },
  {
    id: "m-a-charlie-brown-christmas",
    caption: "a record for the kitchen",
    design: { paper: "red-gingham", ribbon: "pine", tie: "none", stickers: [{ id: "holly", x: 0.2, y: 0.8, r: 18 }], to: "the kitchen", from: "", seed: 5 },
  },
  {
    id: "f-elf",
    caption: "a film for the sofa",
    design: { paper: "kraft-snow", ribbon: "baker", tie: "none", stickers: [{ id: "seal", x: 0.74, y: 0.82, r: 0 }], to: "film night", from: "", seed: 8 },
  },
];

function Home() {
  const season = SHELVES.filter((s) => s.id.endsWith("-season"));
  return (
    <>
      <header className="masthead">
        <h1 className="masthead__word">
          APOLLO
        </h1>
        <nav className="masthead__aisles" aria-label="Aisles">
          {AISLES.map((a, i) => (
            <Fragment key={a.id}>
              {i > 0 && (
                <span className="masthead__dot" aria-hidden="true">
                  ·
                </span>
              )}
              <a href={aislePath(a.id)} onClick={onLink}>
                {a.name}
              </a>
            </Fragment>
          ))}
        </nav>
      </header>
      <main className="home">
        <section className="front">
          <p className="lede">
            Books, records and films, picked by hand for giving. Choose one, have it wrapped at the counter, and send a link. They tear the paper off.
          </p>
        </section>

        <section className="window" aria-labelledby="window-title">
          <h2 id="window-title" className="hand window__title">
            In the window this week
          </h2>
          <div className="window__sill">
            {WINDOW.map((w) => {
              const item = ITEMS[w.id];
              if (!item) return null;
              return (
                <a key={w.id} className="window__gift" href={`/item/${item.id}`} onClick={onLink}>
                  <ParcelView item={item} design={w.design} mode="static" label={`A wrapped ${aisleName(item.aisle).toLowerCase().replace(/s$/, "")}`} sound={false} />
                  <span className="hand window__caption">{w.caption}</span>
                </a>
              );
            })}
          </div>
        </section>

        <section className="doors" aria-label="Aisles">
          {AISLES.map((a) => {
            const shelves = shelvesFor(a.id);
            const covers = [shelves[1], shelves[2], shelves[0]].map((s) => itemsOn(s)[0]).filter(Boolean);
            return (
              <a key={a.id} className={`door door--${a.id}`} href={aislePath(a.id)} onClick={onLink}>
                <span className="door__fan" aria-hidden="true">
                  {covers.map((c) => (
                    <Thing key={c.id} item={c} size={120} />
                  ))}
                </span>
                <span className="door__name">{a.name}</span>
                <span className="door__blurb">{a.blurb}</span>
                <span className="door__go">Browse the shelves →</span>
              </a>
            );
          })}
        </section>

        <section className="table" aria-labelledby="table-title">
          <header className="section-head">
            <h2 id="table-title">On the Christmas table</h2>
            <p>The ones people come back to every December.</p>
          </header>
          {season.map((s) => (
            <Shelf key={s.id} shelf={s} />
          ))}
        </section>

        <HowItWorks />
      </main>
    </>
  );
}

function HowItWorks() {
  return (
    <section className="how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <ol>
        <li>
          <b>Pick something off the shelf.</b> Every title here is chosen by hand to be a good present. Not here? Ask the clerk in any aisle.
        </li>
        <li>
          <b>Wrap it at the counter.</b> Choose the paper, stick on a few stickers, and write a note.
        </li>
        <li>
          <b>Send the link.</b> They tear the paper off and find what you picked, with your note and where to get it.
        </li>
      </ol>
    </section>
  );
}

// ---------------------------------------------------------------- an aisle
function AislePage({ aisle }: { aisle: Aisle }) {
  const a = AISLES.find((x) => x.id === aisle)!;
  useEffect(() => {
    document.title = `${a.name} · APOLLO`;
  }, [a.name]);
  return (
    <>
      <TopBar current={aisle} />
      <main className="aisle">
        <header className="aisle__head">
          <h1>{a.name}</h1>
          <p>{a.blurb}</p>
        </header>
        {shelvesFor(aisle).map((s) => (
          <Shelf key={s.id} shelf={s} />
        ))}
        <Stockroom aisle={aisle} />
      </main>
    </>
  );
}

function Stockroom({ aisle }: { aisle: Aisle }) {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [items, setItems] = useState<GiftItem[] | null>(null);
  const [status, setStatus] = useState<"idle" | "looking" | "error">("idle");
  const [error, setError] = useState("");
  const one = AISLES.find((x) => x.id === aisle)!.one;

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const query = q.trim();
    if (query.length < 2) return;
    setAsked(query);
    setStatus("looking");
    try {
      const found = await searchStockroom(aisle, query);
      remember(found);
      setItems(found);
      setStatus("idle");
    } catch (err) {
      setError((err as Error).message);
      setStatus("error");
    }
  }

  return (
    <section className="stockroom" aria-labelledby={`stock-${aisle}`}>
      <div className="stockroom__ask">
        <h2 id={`stock-${aisle}`}>Not on our shelves?</h2>
        <p>Ask the clerk and they'll look in the stockroom for any {one} you have in mind. We'll wrap it just the same.</p>
        <form onSubmit={ask} className="stockroom__form" role="search">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={aisle === "books" ? "Title or author" : aisle === "music" ? "Album or artist" : "Film title"}
            aria-label={`Look for a ${one}`}
          />
          <button type="submit" disabled={status === "looking"}>
            {status === "looking" ? "Looking…" : "Ask the clerk"}
          </button>
        </form>
      </div>
      {status === "error" && <p className="stockroom__note">{error}</p>}
      {items && status !== "looking" && items.length === 0 && <p className="stockroom__note">Nothing in the stockroom for “{asked}”. Try the title on its own?</p>}
      {items && items.length > 0 && <Shelf items={items} label={{ title: `From the stockroom: “${asked}”`, blurb: "Not hand-picked by us, but every one of them can be wrapped." }} />}
    </section>
  );
}

// ---------------------------------------------------------------- picking one up
function ItemPage({ id }: { id: string }) {
  const { item, error } = useItem(id);
  const shelf = shelfOf(id);
  useEffect(() => {
    if (item) document.title = `${item.title} · APOLLO`;
  }, [item]);

  if (error)
    return (
      <>
        <TopBar />
        <main className="item-page">
          <p className="notice">{error}</p>
        </main>
      </>
    );
  if (!item)
    return (
      <>
        <TopBar />
        <main className="item-page">
          <p className="notice">Fetching it from the stockroom…</p>
        </main>
      </>
    );

  const note = "note" in item ? item.note : undefined;
  const more = shelf ? itemsOn(shelf).filter((x) => x.id !== id) : [];
  return (
    <>
      <TopBar current={item.aisle} />
      <main>
       <div className="item-page">
        <a className="back" href={aislePath(item.aisle)} onClick={onLink}>
          ← {aisleName(item.aisle)}
        </a>
        <div className="item-page__layout">
          <div className="item-page__thing">
            <Thing item={item} size={440} lazy={false} />
          </div>
          <div className="item-page__info">
            <p className="eyebrow">{shelf ? shelf.title : "From the stockroom"}</p>
            <h1>{item.title}</h1>
            <p className="item-page__by">
              {item.creator}
              {item.year ? ` · ${item.year}` : ""}
              {item.genre ? ` · ${item.genre}` : ""}
            </p>
            {note && (
              <figure className="talker">
                <blockquote>{note}</blockquote>
                <figcaption>from the shop</figcaption>
              </figure>
            )}
            <a className="primary item-page__wrap" href={`/wrap/${item.id}`} onClick={onLink}>
              Take it to the wrapping counter
            </a>
            <p className="item-page__fine">
              Wrapping is free. You'll get a link to send, and they open it by tearing the paper off.
            </p>
            <ul className="where">
              {whereToGet(item).map((w) => (
                <li key={w.href}>
                  <a href={w.href} target="_blank" rel="noreferrer">
                    {w.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
       </div>
        {shelf && more.length > 0 && <Shelf items={more} label={{ title: `Also on “${shelf.title}”`, blurb: shelf.blurb }} />}
      </main>
    </>
  );
}
