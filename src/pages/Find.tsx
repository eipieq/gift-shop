import { useEffect, useState } from "react";
import { Box, Button, Card, Container, Flex, Grid, Heading, Section, Text } from "@radix-ui/themes";
import { Gift } from "lucide-react";
import TopBar from "../components/TopBar.tsx";
import FindForm from "../components/FindForm.tsx";
import { ChartRow } from "../components/Charts.tsx";
import { Cover, ItemRow } from "../components/Shelf.tsx";
import { resolveLink, searchEverywhere } from "../api.ts";
import { AISLES } from "../catalogue.ts";
import { onLink, useQuery } from "../router.ts";
import { remember } from "../useItem.ts";
import type { Aisle, GiftItem } from "../types.ts";

export default function Find() {
  const q = useQuery();
  const link = q.match(/https?:\/\/\S+/)?.[0];
  useEffect(() => {
    document.title = "Find something · APOLLO";
  }, []);
  return (
    <>
      <TopBar />
      <main>
        <Section size="2">
          <Container size="4" px="5">
            <Box mb="7">
              <FindForm initial={q} />
            </Box>
            {link ? <FromLink key={link} url={link} /> : q ? <Results key={q} q={q} /> : null}
          </Container>
        </Section>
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
              <Cover item={pick} width="220px" />
            </Flex>
            <Box>
              <Text as="p" size="2" weight="bold" color="gray">
                Is this it?
              </Text>
              <Heading as="h1" size="8" mt="2">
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
        <Box mt="8">
          <Heading as="h2" size="3" color="gray" mb="3">
            Not it?
          </Heading>
          <ItemRow items={items.filter((_, i) => i !== sel)} onPick={(it) => setSel(items.findIndex((x) => x.id === it.id))} />
        </Box>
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
      <Heading as="h1" id="results-title" size="8" mb="6">
        Results for “{q}”
      </Heading>
      {none ? (
        <Note>Nothing found. Try another title, or paste a link.</Note>
      ) : (
        AISLES.map((a) => <ChartRow key={a.id} name={a.name} items={found?.[a.id]} ranked={false} />)
      )}
    </section>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <Text as="p" size="3" color="gray" my="5">
    {children}
  </Text>
);
