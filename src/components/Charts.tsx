import { useEffect, useState } from "react";
import { getCharts, type Chart } from "../api.ts";
import { Box, Callout, Container, Heading, Section, Separator, Text } from "@radix-ui/themes";
import { ItemRow } from "./Shelf.tsx";
import { AISLES } from "../catalogue.ts";
import { remember } from "../useItem.ts";
import type { GiftItem } from "../types.ts";

// What people are buying right now (Apple's top-paid charts), fetched once per visit.
type Charts = Awaited<ReturnType<typeof getCharts>>;
let pending: Promise<Charts> | null = null;
export function useCharts() {
  const [data, setData] = useState<Charts | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    pending ??= getCharts().then((d) => {
      Object.values(d.trending).concat(Object.values(d.christmas)).forEach(remember);
      return d;
    });
    pending.then(
      (d) => live && setData(d),
      (e) => {
        pending = null;
        if (live) setError(e.message);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return { data, error };
}

export default function Charts() {
  const { data, error } = useCharts();
  return (
    <>
      <ChartSection id="trending" title="Trending now" note="The books, records and films people are buying this week." chart={data?.trending} error={error} />
      <Separator size="4" />
      <ChartSection id="christmas" title="Christmas bestsellers" note="This year's Christmas sellers, new ones and old favourites." chart={data?.christmas} error={error} />
    </>
  );
}

function ChartSection({ id, title, note, chart, error }: { id: string; title: string; note: string; chart?: Chart; error: string }) {
  return (
    <Section size="2" aria-labelledby={`${id}-title`}>
      <Container size="4" px="4">
        <Heading as="h2" id={`${id}-title`} size="8">
          {title}
        </Heading>
        <Text as="p" size="3" color="gray" mt="2" mb="6">
          {note}
        </Text>
        {error ? (
          <Callout.Root color="gray">
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        ) : (
          AISLES.map((a) => <ChartRow key={a.id} name={a.name} items={chart?.[a.id]} />)
        )}
        <Text as="p" size="1" color="gray">
          Ranked by Apple's top-paid charts in the US.
        </Text>
      </Container>
    </Section>
  );
}

export function ChartRow({ name, items, ranked = true }: { name: string; items?: GiftItem[]; ranked?: boolean }) {
  if (items && items.length === 0) return null;
  return (
    <Box mb="6">
      <Heading as="h3" size="3" color="gray" mb="3">
        {name}
      </Heading>
      <ItemRow items={items} ranked={ranked} />
    </Box>
  );
}
