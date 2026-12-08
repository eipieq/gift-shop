import { Fragment, useEffect, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { Blockquote, Box, Button, Callout, Card, Container, Flex, Grid, Heading, Section, Text, TextField } from "@radix-ui/themes";
import TopBar from "../components/TopBar.tsx";
import Charts, { useCharts } from "../components/Charts.tsx";
import FindForm from "../components/FindForm.tsx";
import Clerk from "../components/Clerk.tsx";
import Stripe from "../components/Stripe.tsx";
import Find from "./Find.tsx";
import Shelf, { Cover, ratioOf } from "../components/Shelf.tsx";
import CoverStack from "../components/CoverStack.tsx";
import { AISLES, aisleOf, aislePath, art, ITEMS, itemsOn, shelvesFor, whereToGet, type Aisle } from "../catalogue.ts";
import { onLink, onCrumb } from "../router.ts";
import { Breadcrumb } from "@teamofsilicons/silicon-ui/breadcrumb";
import { ButtonLink } from "@teamofsilicons/silicon-ui/button-link";
import { searchStockroom } from "../api.ts";
import { remember, shelfOf, useItem } from "../useItem.ts";
import type { GiftItem } from "../types.ts";

const AISLE_PATHS: Record<string, Aisle> = { books: "books", records: "music", films: "films" };
const STAFF_PICKS = ["b-small-things-like-these", "m-a-charlie-brown-christmas", "f-holdovers", "b-piranesi"];

export default function Shop({ path }: { path: string }) {
  const item = path.match(/^\/item\/([\w-]+)/);
  if (item) return <ItemPage id={item[1]} />;
  if (path === "/find") return <Find />;
  if (path === "/trending") return <TrendingPage />;
  const aisle = AISLE_PATHS[path.replace(/^\/|\/$/g, "")];
  if (aisle) return <AislePage aisle={aisle} />;
  return <Home />;
}

// A line of grey text in place of a page: loading, or what went wrong.
export const Notice = ({ children }: { children: React.ReactNode }) => (
  <Section size="3">
    <Text as="p" size="3" color="gray" align="center">
      {children}
    </Text>
  </Section>
);

// ---------------------------------------------------------------- the shop front
// The shop front: the painted sign and holiday stripe (untouched), then Choosing Keeping's
// warm paper ground paired with Rough Trade's ruled editorial curation bands.
function Home() {
  const picks = STAFF_PICKS.map((id) => ITEMS[id]).filter(Boolean);
  return (
    <>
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
      <main>
        <section className="home-band home-band--hero" aria-labelledby="find-title">
          <div className="home-hero__inner">
            <h2 id="find-title" className="hero-h1">
              <span className="hero-h1__lead">Pick a gift for your friend</span> <span className="hero-h1__soft">and see how well you know them.</span>
            </h2>
            <FindForm align="center" />
          </div>
        </section>

        <section className="home-band" aria-label="At the counter and trending">
          <div className="home-split">
            <div className="home-split__col home-split__col--left">
              <Clerk />
            </div>
            <div className="home-split__col home-split__col--right">
              <TrendingSection />
              <div>
                <div className="section-head" style={{ marginBottom: 0, borderBottom: "none", paddingBottom: 12 }}>
                  <h2 className="editorial-h2">Walk the aisles</h2>
                </div>
                <div className="aisle-index">
                  {AISLES.map((a) => {
                    const count = shelvesFor(a.id).reduce((n, s) => n + s.items.length, 0);
                    return (
                      <a key={a.id} className="aisle-index__cell" href={aislePath(a.id)} onClick={onLink}>
                        <div>
                          <span className="aisle-index__name">{a.name}</span>
                          <p className="aisle-index__blurb">{a.blurb}</p>
                        </div>
                        <span className="aisle-index__meta">{count} hand-picked</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {picks.length > 0 && (
          <section className="home-band home-band--warm" aria-labelledby="season-picks-title">
            <div className="section-head section-head--strong">
              <h2 id="season-picks-title" className="editorial-h2">
                On the counter this week
              </h2>
              <ButtonLink href="/books" onClick={onLink} variant="soft" size="sm">
          Explore shelves
        </ButtonLink>
            </div>
            <div className="staff-grid">
              {picks.map((item) => (
                <a key={item.id} className="staff-card" href={`/item/${item.id}`} onClick={onLink}>
                  <div className="staff-card__frame">
                    <div className="staff-card__cover" style={{ aspectRatio: String(ratioOf(item)), width: item.aisle === "music" ? "86%" : "70%" }}>
                      <img src={art(item, 400)} alt="" loading="lazy" decoding="async" />
                    </div>
                  </div>
                  <span className="staff-card__tag">{aisleOf(item.aisle).one}</span>
                  <h3 className="staff-card__title">{item.title}</h3>
                  <p className="staff-card__creator">
                    {item.creator} · {item.year}
                  </p>
                  <p className="staff-card__note">{item.note}</p>
                </a>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}

// A way into the trending page: the top book, film and record this week.
function TrendingSection() {
  const { data, error } = useCharts();
  const top = data ? [data.trending.books[0], data.trending.films[0], data.trending.music[0]].filter(Boolean) : [];
  return (
    <section aria-labelledby="trending-now-title">
      <div className="section-head">
        <h2 id="trending-now-title" className="editorial-h2">
          Trending now
        </h2>
        <ButtonLink href="/trending" onClick={onLink} variant="soft" size="sm">
          See all
        </ButtonLink>
      </div>
      {error ? (
        <Text size="2" color="gray">
          {error}
        </Text>
      ) : (
        <CoverStack items={data ? top : undefined} />
      )}
    </section>
  );
}

function TrendingPage() {
  useEffect(() => {
    document.title = "Trending · APOLLO";
  }, []);
  return (
    <>
      <TopBar />
      <main>
        <Charts />
      </main>
    </>
  );
}

// ---------------------------------------------------------------- an aisle
function AislePage({ aisle }: { aisle: Aisle }) {
  const a = aisleOf(aisle);
  useEffect(() => {
    document.title = `${a.name} · APOLLO`;
  }, [a.name]);
  return (
    <>
      <TopBar current={aisle} />
      <main>
        <Section size="2">
          <Container size="4" px="5">
            <Heading as="h1" size="9">
              {a.name}
            </Heading>
            <Text as="p" size="4" color="gray" mt="2">
              {a.blurb}
            </Text>
            {shelvesFor(aisle).map((s) => (
              <Shelf key={s.id} shelf={s} />
            ))}
            <Stockroom aisle={aisle} />
          </Container>
        </Section>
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
  const one = aisleOf(aisle).one;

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
    <Box asChild mt="9">
      <section aria-labelledby={`stock-${aisle}`}>
        <Card size="4">
          <Heading as="h2" size="6" id={`stock-${aisle}`}>
            Not on our shelves?
          </Heading>
          <Text as="p" size="3" color="gray" mt="2">
            Ask the clerk and they'll look in the stockroom for any {one} you have in mind. We'll wrap it just the same.
          </Text>
          <Box asChild mt="4" maxWidth="560px">
            <form onSubmit={ask} role="search">
              <Flex gap="2">
                <Box flexGrow="1">
                  <TextField.Root
                    size="3"
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={aisle === "books" ? "Title or author" : aisle === "music" ? "Album or artist" : "Film title"}
                    aria-label={`Look for a ${one}`}
                  >
                    <TextField.Slot>
                      <Search size={16} aria-hidden="true" />
                    </TextField.Slot>
                  </TextField.Root>
                </Box>
                <Button type="submit" size="3" loading={status === "looking"}>
                  Ask the clerk
                </Button>
              </Flex>
            </form>
          </Box>
          {status === "error" && (
            <Callout.Root color="red" mt="4">
              <Callout.Text>{error}</Callout.Text>
            </Callout.Root>
          )}
          {items && status !== "looking" && items.length === 0 && (
            <Text as="p" size="2" color="gray" mt="4">
              Nothing in the stockroom for “{asked}”. Try the title on its own?
            </Text>
          )}
        </Card>
        {items && items.length > 0 && <Shelf items={items} label={{ title: `From the stockroom: “${asked}”`, blurb: "Not hand-picked by us, but every one of them can be wrapped." }} />}
      </section>
    </Box>
  );
}

// ---------------------------------------------------------------- picking one up
function ItemPage({ id }: { id: string }) {
  const { item, error } = useItem(id);
  const shelf = shelfOf(id);
  useEffect(() => {
    if (item) document.title = `${item.title} · APOLLO`;
  }, [item]);

  if (error || !item)
    return (
      <>
        <TopBar />
        <main>
          <Notice>{error || "Fetching it from the stockroom…"}</Notice>
        </main>
      </>
    );

  const note = "note" in item ? item.note : undefined;
  const more = shelf ? itemsOn(shelf).filter((x) => x.id !== id) : [];
  return (
    <>
      <TopBar current={item.aisle} />
      <main>
        <Section size="2">
          <Container size="4" px="5">
            <Breadcrumb includesCurrent={false} items={[{ label: aisleOf(item.aisle).name, href: aislePath(item.aisle), onClick: onCrumb }]} />
            <Grid columns={{ initial: "1", sm: "2" }} gap={{ initial: "6", sm: "9" }} align="center" mt="5">
              <Flex justify="center">
                <Cover item={item} width={item.aisle === "music" ? "400px" : "340px"} />
              </Flex>
              <Box maxWidth="480px">
                <Text as="p" size="2" color="gray" weight="medium">
                  {shelf ? shelf.title : "From the stockroom"}
                </Text>
                <Heading as="h1" size="8" mt="2">
                  {item.title}
                </Heading>
                <Text as="p" size="4" color="gray" mt="2">
                  {item.creator}
                  {item.year ? ` · ${item.year}` : ""}
                  {item.genre ? ` · ${item.genre}` : ""}
                </Text>
                {note && (
                  <Box mt="5">
                    <Blockquote size="3">{note}</Blockquote>
                    <Text as="p" size="1" color="gray" mt="2">
                      From the shop
                    </Text>
                  </Box>
                )}
                <Flex direction="column" mt="6">
                  <Button asChild size="4">
                    <a href={`/wrap/${item.id}`} onClick={onLink}>
                      Take it to the wrapping counter
                    </a>
                  </Button>
                </Flex>
                <Text as="p" size="1" color="gray" mt="2">
                  Wrapping is free. You'll get a link to send, and they open it by tearing the paper off.
                </Text>
                <WhereToGet item={item} />
              </Box>
            </Grid>
            {shelf && more.length > 0 && <Shelf items={more} label={{ title: `Also on “${shelf.title}”`, blurb: shelf.blurb }} />}
          </Container>
        </Section>
      </main>
    </>
  );
}

// Where to buy, listen or watch: small grey buttons that leave the site.
export function WhereToGet({ item }: { item: Parameters<typeof whereToGet>[0] }) {
  return (
    <Flex wrap="wrap" gap="2" mt="5">
      {whereToGet(item).map((w) => (
        <Button key={w.href} asChild size="2" variant="soft" color="gray">
          <a href={w.href} target="_blank" rel="noreferrer">
            {w.label} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </Button>
      ))}
    </Flex>
  );
}
