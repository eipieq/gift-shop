import { useEffect, useState } from "react";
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
        <FindForm initial={q} />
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

  if (error) return <p className="find__note">{error}</p>;
  if (!items) return <p className="find__note">Reading the link…</p>;
  if (!items.length) return <p className="find__note">We couldn't find that one. Try searching by name.</p>;
  const pick = items[sel];
  return (
    <>
      <section className="confirm" aria-labelledby="confirm-q">
        <div className="confirm__thing">
          <Thing item={pick} size={240} lazy={false} />
        </div>
        <div>
          <h1 id="confirm-q" className="confirm__q">
            Is this it?
          </h1>
          <p className="confirm__title">{pick.title}</p>
          <p className="confirm__by">{[pick.creator, pick.year].filter(Boolean).join(" · ")}</p>
          <a className="primary confirm__wrap" href={`/wrap/${pick.id}`} onClick={onLink}>
            <Gift className="icon" aria-hidden="true" /> Wrap it
          </a>
        </div>
      </section>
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
      <h1 id="results-title" className="find__title">
        Results for “{q}”
      </h1>
      {none ? (
        <p className="find__note">Nothing found. Try another title, or paste a link.</p>
      ) : (
        ROWS.map((r) => <ChartRow key={r.aisle} aisle={r.aisle} name={r.name} items={found?.[r.aisle]} ranked={false} />)
      )}
    </section>
  );
}
