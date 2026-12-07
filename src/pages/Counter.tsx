import { useEffect, useMemo, useRef, useState } from "react";
import TopBar from "../components/TopBar.tsx";
import ParcelView from "../components/ParcelView.tsx";
import { PaperSwatch, RibbonSwatch, StickerSwatch } from "../components/Swatches.tsx";
import { PAPERS, paperById } from "../wrap/papers.ts";
import { RIBBONS, ribbonById, type Tie } from "../wrap/ribbons.ts";
import { STICKERS } from "../wrap/stickers.ts";
import { DEFAULT_DESIGN, type Design, type Parcel, type Phase } from "../wrap/parcel.ts";
import { aisleName, AISLES } from "../catalogue.ts";
import { createGift } from "../api.ts";
import { onLink } from "../router.ts";
import { useItem } from "../useItem.ts";
import { isMuted, setMuted } from "../wrap/sound.ts";

const TIES: { id: Tie; name: string }[] = [
  { id: "cross", name: "Cross" },
  { id: "band", name: "Band" },
  { id: "none", name: "No ribbon" },
];

// A starting wrap that suits what's inside.
function firstDesign(aisle: string): Design {
  const seed = 1 + Math.floor(Math.random() * 1e6);
  if (aisle === "music") return { ...DEFAULT_DESIGN, paper: "red-gingham", ribbon: "pine", seed };
  if (aisle === "films") return { ...DEFAULT_DESIGN, paper: "kraft-snow", ribbon: "baker", seed };
  return { ...DEFAULT_DESIGN, seed };
}

export default function Counter({ itemId }: { itemId: string }) {
  const { item, error } = useItem(itemId);
  const [design, setDesign] = useState<Design>(() => firstDesign(itemId[0] === "m" ? "music" : itemId[0] === "f" ? "films" : "books"));
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"edit" | "open">("edit");
  const [phase, setPhase] = useState<Phase>("wrapped");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [muted, setMute] = useState(isMuted);
  const parcel = useRef<Parcel | null>(null);

  useEffect(() => {
    if (item) document.title = `Wrapping ${item.title} · APOLLO`;
  }, [item]);

  const set = (patch: Partial<Design>) => setDesign((d) => ({ ...d, ...patch }));
  const one = item ? AISLES.find((a) => a.id === item.aisle)!.one : "gift";

  const caption = useMemo(() => {
    if (mode === "edit") return design.stickers.length ? "drag a sticker to move it, tap to turn it, drag it off to peel it" : "this is how it'll arrive";
    if (hint) return hint;
    if (phase === "tearing") return "now tear the paper off";
    if (phase === "open") return `and there's the ${one}`;
    return design.tie === "none" ? "tear the paper off" : "pull the ribbon to untie it";
  }, [mode, hint, phase, design.tie, design.stickers.length, one]);

  if (error || !item)
    return (
      <>
        <TopBar />
        <main className="counter">
          <p className="notice">{error || "Fetching it from the stockroom…"}</p>
        </main>
      </>
    );

  async function wrap() {
    setBusy(true);
    setProblem("");
    try {
      const { id } = await createGift({ item: { id: item!.id }, design, tag: { to: design.to, from: design.from, note } });
      setSent(`${location.origin}/g/${id}`);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(sent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the link is still there to select */
    }
  }

  const share = () =>
    navigator
      .share?.({
        title: design.to ? `A gift for ${design.to}` : "A gift for you",
        text: `I wrapped a ${one} for you. Pull the ribbon and tear it open.`,
        url: sent!,
      })
      .catch(() => {});

  const tryIt = () => {
    setHint("");
    setPhase(design.tie === "none" ? "tearing" : "wrapped");
    setMode("open");
  };

  return (
    <>
      <TopBar current={item.aisle} />
      <main className="counter">
        <div className="counter__layout">
          <section className="counter__stage" aria-label="Your gift">
            <div className="counter__stagebar">
              <a className="back" href={`/item/${item.id}`} onClick={onLink}>
                ← {item.title}
              </a>
              <button
                className="sound-toggle"
                aria-pressed={!muted}
                onClick={() => {
                  setMuted(!muted);
                  setMute(!muted);
                }}
              >
                {muted ? "Sound off" : "Sound on"}
              </button>
            </div>
            <ParcelView
              item={item}
              design={design}
              mode={mode}
              label={`A ${one} wrapped in ${paperById(design.paper).name.toLowerCase()}${design.tie === "none" ? "" : `, tied with ${ribbonById(design.ribbon).name.toLowerCase()}`}.`}
              onDesign={(d) => setDesign((cur) => ({ ...cur, stickers: d.stickers }))}
              onPhase={(p) => {
                setPhase(p);
                setHint("");
              }}
              onHint={setHint}
              onReady={(p) => (parcel.current = p)}
              sound={!muted}
              className="counter__parcel"
            />
            <div className="stage-foot">
              <p className="hand stage-foot__caption" aria-live="polite">
                {caption}
              </p>
              <div className="stage-foot__actions">
                {mode === "edit" ? (
                  <button className="link-button" onClick={tryIt}>
                    try opening it
                  </button>
                ) : (
                  <>
                    {(phase === "wrapped" || phase === "untying") && design.tie !== "none" && (
                      <button className="link-button" onClick={() => parcel.current?.autoUntie()}>
                        untie it for me
                      </button>
                    )}
                    {phase === "tearing" && (
                      <button className="link-button" onClick={() => parcel.current?.autoTear()}>
                        tear it for me
                      </button>
                    )}
                    <button className="link-button" onClick={() => setMode("edit")}>
                      wrap it back up
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>

          <aside className="counter__tools">
            {sent ? (
              <div className="sent">
                <p className="eyebrow">Wrapped and ready</p>
                <h1>Send it to {design.to || "them"}</h1>
                <p>They'll pull the ribbon, tear the paper off and find {item.title}, with your note and where to get it.</p>
                <div className="sent__link">
                  <input readOnly value={sent} onFocus={(e) => e.target.select()} aria-label="Gift link" />
                  <button onClick={copy}>{copied ? "Copied" : "Copy"}</button>
                </div>
                <div className="sent__more">
                  {"share" in navigator && (
                    <button className="primary" onClick={share}>
                      Send it
                    </button>
                  )}
                  <a className="ghost" href={sent} target="_blank" rel="noreferrer">
                    Open it yourself ↗
                  </a>
                </div>
                <p className="sent__again">
                  <button className="link-button" onClick={() => setSent(null)}>
                    Change the wrapping
                  </button>{" "}
                  ·{" "}
                  <a href="/" onClick={onLink}>
                    Wrap something else
                  </a>
                </p>
              </div>
            ) : (
              <>
                <header className="counter__head">
                  <h1>The wrapping counter</h1>
                  <p>
                    Inside: <b>{item.title}</b>, {item.creator}. {aisleName(item.aisle) === "Records" ? "A record" : `A ${one}`}, wrapped your way.
                  </p>
                </header>

                <Step n={1} title="The paper" value={paperById(design.paper).name}>
                  <div className="papers" role="radiogroup" aria-label="The paper">
                    {PAPERS.map((p) => (
                      <button
                        key={p.id}
                        role="radio"
                        aria-checked={design.paper === p.id}
                        aria-label={p.name}
                        title={p.name}
                        className="pick pick--paper"
                        onClick={() => set({ paper: p.id })}
                      >
                        <PaperSwatch id={p.id} />
                      </button>
                    ))}
                  </div>
                </Step>

                <Step n={2} title="The ribbon" value={design.tie === "none" ? "No ribbon" : ribbonById(design.ribbon).name}>
                  <div className="ties" role="radiogroup" aria-label="How it's tied">
                    {TIES.map((t) => (
                      <button key={t.id} role="radio" aria-checked={design.tie === t.id} className="tie" onClick={() => set({ tie: t.id })}>
                        {t.name}
                      </button>
                    ))}
                  </div>
                  {design.tie !== "none" ? (
                    <div className="ribbons" role="radiogroup" aria-label="The ribbon">
                      {RIBBONS.map((r) => (
                        <button
                          key={r.id}
                          role="radio"
                          aria-checked={design.ribbon === r.id}
                          aria-label={r.name}
                          title={r.name}
                          className="pick pick--ribbon"
                          onClick={() => set({ ribbon: r.id })}
                        >
                          <RibbonSwatch id={r.id} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="step__note">No ribbon means no tag, since the tag hangs from the ribbon. Your names still go in the note.</p>
                  )}
                </Step>

                <Step
                  n={3}
                  title="Stickers"
                  value={design.stickers.length ? `${design.stickers.length} on` : ""}
                  action={design.stickers.length ? { label: "Take them off", run: () => set({ stickers: [] }) } : undefined}
                >
                  <div className="stickers">
                    {STICKERS.map((s) => (
                      <button
                        key={s.id}
                        className="pick pick--sticker"
                        aria-label={`Stick on: ${s.name}`}
                        title={s.name}
                        disabled={design.stickers.length >= 14 || mode !== "edit"}
                        onClick={() => parcel.current?.addSticker(s.id)}
                      >
                        <StickerSwatch id={s.id} />
                      </button>
                    ))}
                  </div>
                  <p className="step__note">Tap one to stick it on. On the gift, drag it to move it, tap it to turn it, or drag it off to peel it away.</p>
                </Step>

                <Step n={4} title="The tag and a note">
                  <div className="tag-fields">
                    <label>
                      To
                      <input value={design.to} onChange={(e) => set({ to: e.target.value })} maxLength={24} placeholder="their name" />
                    </label>
                    <label>
                      From
                      <input value={design.from} onChange={(e) => set({ from: e.target.value })} maxLength={24} placeholder="your name" />
                    </label>
                  </div>
                  <label className="note-field">
                    <span>
                      A note, found inside <span className="count">{note.length}/280</span>
                    </span>
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={3} placeholder={`I saw this and thought of you.`} />
                  </label>
                </Step>

                <div className="counter__send">
                  {problem && <p className="error">{problem}</p>}
                  <button className="primary" onClick={wrap} disabled={busy}>
                    {busy ? "Wrapping…" : "Wrap it and get the link"}
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}

function Step({
  n,
  title,
  value,
  action,
  children,
}: {
  n: number;
  title: string;
  value?: string;
  action?: { label: string; run: () => void };
  children: React.ReactNode;
}) {
  return (
    <section className="step">
      <h2 className="step__title">
        <span className="step__n">{n}</span>
        {title}
        {value && <span className="step__value">{value}</span>}
        {action && (
          <button className="link-button step__action" onClick={action.run}>
            {action.label}
          </button>
        )}
      </h2>
      {children}
    </section>
  );
}
