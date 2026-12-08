import { useEffect, useState } from "react";
import { Box, Button, Card, Flex, Grid, Heading, Text } from "@radix-ui/themes";
import { Gift } from "lucide-react";
import TopBar from "../components/TopBar.tsx";
import FindForm from "../components/FindForm.tsx";
import { ChartRow, ROWS } from "../components/Charts.tsx";
import { Thing } from "../components/Shelf.tsx";
import { art } from "../catalogue.ts";
import { resolveLink, searchEverywhere } from "../api.ts";
import { onLink } from "../router.ts";
import { remember } from "../useItem.ts";
import type { Aisle, GiftItem } from "../types.ts";

function useQuery() {
  const read = () => new URLSearchParams(location.search).get("q")?.trim() ?? "";
  const [q, setQ] = useState(read);
  useEffect(() => {
    const on = () => setQ(read());
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  return q;
}

export default function Find() {
  const q = useQuery();
  const link = q.match(/https?:\/\/\S+/)?.[0];
  useEffect(() => {
    document.title = "Find something · APOLLO";
  }, []);
  return (
    <>
      <TopBar />
      <main className="home find">
        <Box mb="6">
          <FindForm initial={q} />
        </Box>
        {link ? <FromLink key={link} url={link} /> : q ? <Results key={q} q={q} /> : null}
      </main>
    </>
  );
}

// A shop link: show the match and ask before wrapping.
function FromLink({ url }: { url: string }) {
  const [items, setItems] = useState<GiftItem[] | null>(null);
  const [error, setError] = useState("");
  const [sel, setSel] = useState(0);
  useEffect(() => {
    resolveLink(url).then(
      (r) => {
        remember(r.items);
        setItems(r.items);
      },
      (e) => setError(e.message),
    );
  }, [url]);

  if (error) return <Note>{error}</Note>;
  if (!items) return <Note>Reading the link…</Note>;
  if (!items.length) return <Note>We couldn't find that one. Try searching by name.</Note>;
  const pick = items[sel];
  return (
    <>
      <Box maxWidth="860px">
        <Card size="4">
          <Grid columns={{ initial: "1", sm: "auto 1fr" }} gap="6" align="center">
            <Flex justify="center">
              <Thing item={pick} size={240} lazy={false} />
            </Flex>
            <Box>
              <Text as="p" size="2" weight="bold" color="gray">
                Is this it?
              </Text>
              <Heading as="h1" size="8" weight="regular" mt="2">
                {pick.title}
              </Heading>
              <Text as="p" size="3" color="gray" mt="2">
                {[pick.creator, pick.year].filter(Boolean).join(" · ")}
              </Text>
              <Button asChild size="4" mt="6">
                <a href={`/wrap/${pick.id}`} onClick={onLink}>
                  <Gift size={18} aria-hidden="true" /> Wrap it
                </a>
              </Button>
            </Box>
          </Grid>
        </Card>
      </Box>
      {items.length > 1 && (
        <div className="chart-row find__others">
          <h2 className="chart-row__label">Not it?</h2>
          <ol className="chart-row__track">
            {items.map((it, i) =>
              i === sel ? null : (
                <li key={it.id}>
                  <button className={`chart-card chart-card--${it.aisle}`} onClick={() => setSel(i)}>
                    <span className="chart-card__cover">
                      <img src={art(it, 400)} alt="" loading="lazy" />
                    </span>
                    <span className="chart-card__title">{it.title}</span>
                    {it.creator && <span className="chart-card__by">{it.creator}</span>}
                  </button>
                </li>
              ),
            )}
          </ol>
        </div>
      )}
    </>
  );
}

// A title: what we found in each aisle.
function Results({ q }: { q: string }) {
  const [found, setFound] = useState<Record<Aisle, GiftItem[]> | null>(null);
  useEffect(() => {
    searchEverywhere(q).then((r) => {
      Object.values(r).forEach(remember);
      setFound(r);
    });
  }, [q]);
  const none = found && Object.values(found).every((l) => !l.length);
  return (
    <section aria-labelledby="results-title">
      <Heading as="h1" id="results-title" size="8" weight="regular" mb="5">
        Results for “{q}”
      </Heading>
      {none ? (
        <Note>Nothing found. Try another title, or paste a link.</Note>
      ) : (
        ROWS.map((r) => <ChartRow key={r.aisle} aisle={r.aisle} name={r.name} items={found?.[r.aisle]} ranked={false} />)
      )}
    </section>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <Text as="p" size="3" color="gray" my="5">
    {children}
  </Text>
);
