import { useEffect, useState } from "react";
import { getCharts, type Chart } from "../api.ts";
import { art } from "../catalogue.ts";
import { onLink } from "../router.ts";
import { remember } from "../useItem.ts";
import type { Aisle, GiftItem } from "../types.ts";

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

export const ROWS: { aisle: Aisle; name: string }[] = [
  { aisle: "books", name: "Books" },
  { aisle: "music", name: "Records" },
  { aisle: "films", name: "Films" },
];

export default function Charts() {
  const { data, error } = useCharts();
  return (
    <>
      <ChartSection
        id="trending"
        title="Trending now"
        note="The books, records and films people are buying this week."
        chart={data?.trending}
        error={error}
      />
      <ChartSection
        id="christmas"
        title="Christmas bestsellers"
        note="This year's Christmas sellers, new ones and old favourites."
        chart={data?.christmas}
        error={error}
        tone="christmas"
      />
    </>
  );
}

function ChartSection({ id, title, note, chart, error, tone }: { id: string; title: string; note: string; chart?: Chart; error: string; tone?: "christmas" }) {
  return (
    <section className={`charts ${tone ? `charts--${tone}` : ""}`} aria-labelledby={`${id}-title`}>
      <div className="charts__inner">
        <header className="charts__head">
          <h2 id={`${id}-title`} className="charts__title">
            {title}
          </h2>
          <p className="charts__note">{note}</p>
        </header>
        {error ? (
          <p className="charts__error">{error}</p>
        ) : (
          ROWS.map((r) => <ChartRow key={r.aisle} aisle={r.aisle} name={r.name} items={chart?.[r.aisle]} />)
        )}
        <p className="charts__source">Ranked by Apple's top-paid charts in the US.</p>
      </div>
    </section>
  );
}

export function ChartRow({ aisle, name, items, ranked = true }: { aisle: Aisle; name: string; items?: GiftItem[]; ranked?: boolean }) {
  if (items && items.length === 0) return null;
  return (
    <div className={`chart-row chart-row--${aisle}`}>
      <h3 className="chart-row__label">{name}</h3>
      <ol className="chart-row__track" aria-busy={!items}>
        {items
          ? items.map((item, i) => (
              <li key={item.id}>
                <a className="chart-card" href={`/item/${item.id}`} onClick={onLink}>
                  <span className="chart-card__cover">
                    <img src={art(item, 400)} alt="" loading="lazy" decoding="async" />
                  </span>
                  {ranked && <span className="chart-card__rank">{i + 1}</span>}
                  <span className="chart-card__title">{item.title}</span>
                  {item.creator && <span className="chart-card__by">{item.creator}</span>}
                </a>
              </li>
            ))
          : Array.from({ length: 7 }, (_, i) => (
              <li key={i} aria-hidden="true">
                <span className="chart-card chart-card--ghost">
                  <span className="chart-card__cover" />
                </span>
              </li>
            ))}
      </ol>
    </div>
  );
}
