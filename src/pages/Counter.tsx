import { useState } from "react";
import WrappedGift from "../components/WrappedGift.tsx";
import { createGift } from "../api.ts";
import { BOWS, PAPERS } from "../options.ts";
import type { Item } from "../types.ts";

export default function Counter({ item, onBack, onDone }: { item: Item; onBack: () => void; onDone: () => void }) {
  const [paper, setPaper] = useState(PAPERS[0].src);
  const [bow, setBow] = useState(BOWS[0].src);
  const [to, setTo] = useState("");
  const [from, setFrom] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function wrap() {
    setBusy(true);
    setError("");
    try {
      const { id } = await createGift({ item, wrap: { paper, bow }, tag: { to, from, note } });
      setLink(`${location.origin}/g/${id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the link is still selectable */
    }
  }

  const tag = (to || from) && (
    <span className="handwriting">
      {to && <>To {to}</>}
      {to && from && <br />}
      {from && <>love, {from}</>}
    </span>
  );

  return (
    <main className="counter">
      <button className="back" onClick={link ? onDone : onBack}>
        ← {link ? "Back to the shop" : "Pick something else"}
      </button>

      <div className="counter__layout">
        <section className="counter__stage" aria-label="Your gift">
          <WrappedGift aisle={item.aisle} paper={paper} bow={bow} tag={tag || undefined} />
          <p className="counter__what">
            Inside: <b>{item.title}</b>
            {item.creator ? ` · ${item.creator}` : ""}
          </p>
        </section>

        <section className="counter__tools">
          {link ? (
            <div className="sent">
              <h2>Wrapped and ready</h2>
              <p>Send this link to {to || "your friend"}. They'll get to unwrap it.</p>
              <div className="sent__link">
                <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Gift link" />
                <button onClick={copy}>{copied ? "Copied" : "Copy"}</button>
              </div>
              <a className="sent__preview" href={link} target="_blank" rel="noreferrer">
                Preview the unwrapping ↗
              </a>
            </div>
          ) : (
            <>
              <h2>Wrap it your way</h2>

              <fieldset>
                <legend>Paper</legend>
                <div className="swatches">
                  {PAPERS.map((p) => (
                    <button
                      key={p.id}
                      className={`swatch ${p.src === paper ? "is-on" : ""}`}
                      style={{ backgroundImage: `url("${p.src}")` }}
                      onClick={() => setPaper(p.src)}
                      aria-label={p.name}
                      aria-pressed={p.src === paper}
                      title={p.name}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Bow</legend>
                <div className="bows">
                  {BOWS.map((b) => (
                    <button
                      key={b.id}
                      className={`bow-pick ${b.src === bow ? "is-on" : ""}`}
                      onClick={() => setBow(b.src)}
                      aria-label={b.name}
                      aria-pressed={b.src === bow}
                      title={b.name}
                    >
                      <img src={b.src} alt="" />
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Gift tag</legend>
                <div className="tag-fields">
                  <label>
                    To
                    <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={60} placeholder="Maya" />
                  </label>
                  <label>
                    From
                    <input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={60} placeholder="Sam" />
                  </label>
                </div>
                <label className="note">
                  A note inside
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={3} placeholder="For the long train ride home." />
                  <span className="note__count">{note.length}/280</span>
                </label>
              </fieldset>

              {error && <p className="error">{error}</p>}
              <button className="primary" onClick={wrap} disabled={busy}>
                {busy ? "Wrapping…" : "Wrap it & get the link"}
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
