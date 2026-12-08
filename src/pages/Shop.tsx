import { Fragment, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Smile } from "lucide-react";
import TopBar from "../components/TopBar.tsx";
import Charts, { useCharts } from "../components/Charts.tsx";
import FindForm from "../components/FindForm.tsx";
import { Box, Card, Flex, Heading, Text } from "@radix-ui/themes";
import Stripe from "../components/Stripe.tsx";
import Find from "./Find.tsx";
import Shelf, { Thing } from "../components/Shelf.tsx";
import { AISLES, aisleName, art, itemsOn, shelvesFor, whereToGet, type Aisle } from "../catalogue.ts";
import { onLink } from "../router.ts";
import { searchStockroom } from "../api.ts";
import { remember, shelfOf, useItem } from "../useItem.ts";
import type { GiftItem } from "../types.ts";

const AISLE_PATHS: Record<string, Aisle> = { books: "books", records: "music", films: "films" };
export const aislePath = (a: Aisle) => `/${a === "music" ? "records" : a}`;

export default function Shop({ path }: { path: string }) {
  const item = path.match(/^\/item\/([\w-]+)/);
  if (item) return <ItemPage id={item[1]} />;
  if (path === "/find") return <Find />;
  if (path === "/trending") return <TrendingPage />;
  const aisle = AISLE_PATHS[path.replace(/^\/|\/$/g, "")];
  if (aisle) return <AislePage aisle={aisle} />;
  return <Home />;
}

// ---------------------------------------------------------------- the shop front
// The shop front: the sign, the stripe, then find-something and trending, filling the first screen.
function Home() {
  return (
    <div className="front">
      <header className="masthead">
        <h1 className="masthead__word">APOLLO</h1>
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
      <Stripe />
      <main className="home hero">
        <Flex asChild direction="column" justify="center" gap="5" className="hero__half">
          <section aria-labelledby="find-title">
            <Heading as="h2" id="find-title" size="8" style={{ lineHeight: 1.3, fontWeight: 600 }}>
              Pick a gift for your friend and see how well you know{" "}
              <span style={{ whiteSpace: "nowrap" }}>
                them <Smile size="0.9em" strokeWidth={2.4} aria-label="smile" style={{ verticalAlign: "-0.1em" }} />
              </span>
            </Heading>
            <Box>
              <FindForm />
              <Text as="p" size="2" color="gray" mt="3">
                Paste a link from Amazon, Apple, Spotify, MUBI, Goodreads or Letterboxd
              </Text>
            </Box>
          </section>
        </Flex>
        <TrendingCard />
      </main>
    </div>
  );
}

// A way into the trending page: the top book, record and film this week.
function TrendingCard() {
  const { data } = useCharts();
  const covers = data ? [data.trending.books[0], data.trending.music[0], data.trending.films[0]].filter(Boolean) : [];
  return (
    <Flex direction="column" justify="center" align="start" className="hero__half">
      <Box asChild maxWidth="460px" width="100%">
        <Card asChild size="4">
          <a href="/trending" onClick={onLink}>
            <Flex direction="column" gap="3">
              <span className="hero__covers" aria-hidden="true">
                {covers.map((c) => (
                  <img key={c.id} className={`hero__cover hero__cover--${c.aisle}`} src={art(c, 400)} alt="" />
                ))}
              </span>
              <Heading as="h2" size="8" weight="regular">
                Trending now
              </Heading>
              <Flex align="center" gap="1">
                <Text size="3" color="gray">
                  This week's bestsellers
                </Text>
                <ArrowRight size={16} color="var(--gray-11)" aria-hidden="true" />
              </Flex>
            </Flex>
          </a>
        </Card>
      </Box>
    </Flex>
  );
}

function TrendingPage() {
  useEffect(() => {
    document.title = "Trending · APOLLO";
  }, []);
  return (
    <>
      <TopBar />
      <main className="home">
        <Charts />
      </main>
    </>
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
          <ArrowLeft className="icon" aria-hidden="true" /> {aisleName(item.aisle)}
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
                    {w.label} <ArrowUpRight className="icon" aria-hidden="true" />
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
