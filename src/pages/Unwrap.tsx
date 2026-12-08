import { useEffect, useRef, useState } from "react";
import ParcelView from "../components/ParcelView.tsx";
import NeonSign from "../components/NeonSign.tsx";
import { Thing } from "../components/Shelf.tsx";
import { getGift, markOpened } from "../api.ts";
import { AISLES, whereToGet } from "../catalogue.ts";
import { onLink } from "../router.ts";
import { isMuted, setMuted } from "../wrap/sound.ts";
import type { Design, Parcel, Phase } from "../wrap/parcel.ts";
import type { Gift } from "../types.ts";

export default function Unwrap({ id }: { id: string }) {
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>("wrapped");
  const [hint, setHint] = useState("");
  const [muted, setMute] = useState(isMuted);
  const parcel = useRef<Parcel | null>(null);
  const reveal = useRef<HTMLElement>(null);

  useEffect(() => {
    getGift(id).then(
      (g) => {
        setGift(g);
        setPhase(g.design.tie === "none" ? "tearing" : "wrapped");
        document.title = g.tag.to ? `${g.tag.to}, a gift for you · APOLLO` : "A gift for you · APOLLO";
      },
      (e) => setError(e.message),
    );
  }, [id]);

  useEffect(() => {
    if (phase !== "open" || !gift) return;
    markOpened(gift.id).catch(() => {});
    const t = setTimeout(() => reveal.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), gift.item.aisle === "music" ? 2600 : 1900);
    return () => clearTimeout(t);
  }, [phase, gift]);

  if (error)
    return (
      <main className="unwrap unwrap--empty">
        <NeonSign small />
        <p className="notice">{error}</p>
        <a className="primary" href="/" onClick={onLink}>
          Visit the shop
        </a>
      </main>
    );
  if (!gift)
    return (
      <main className="unwrap unwrap--empty">
        <NeonSign small />
        <p className="notice hand">fetching your gift…</p>
      </main>
    );

  const { item, tag } = gift;
  const one = AISLES.find((a) => a.id === item.aisle)!.one;
  const design: Design = { ...gift.design, paper: gift.design.paper as Design["paper"], stickers: gift.design.stickers as Design["stickers"], to: tag.to, from: tag.from };
  const open = phase === "open";
  const caption = open
    ? `and there's the ${one}`
    : hint || (phase === "tearing" ? "now tear the paper off" : phase === "sliding" ? "there it goes" : "pull the ribbon to untie it");

  return (
    <main className={`unwrap ${open ? "is-open" : ""}`}>
      <header className="unwrap__head">
        <a href="/" onClick={onLink} className="unwrap__sign" aria-label="APOLLO">
          <NeonSign small />
        </a>
        <h1>{tag.to ? `${tag.to}, a gift for you` : "A gift for you"}</h1>
        {tag.from && <p className="unwrap__from">from {tag.from}</p>}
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
      </header>

      <section className="unwrap__stage" aria-label="Your gift">
        <ParcelView
          item={item}
          design={design}
          mode="open"
          label={open ? `${item.title} by ${item.creator}` : `A wrapped gift. Pull the ribbon, then tear the paper off.`}
          onPhase={(p) => {
            setPhase(p);
            setHint("");
          }}
          onHint={setHint}
          onReady={(p) => (parcel.current = p)}
          sound={!muted}
        />
      </section>

      <div className="stage-foot">
        <p className="hand stage-foot__caption" aria-live="polite">
          {caption}
        </p>
        {!open && (
          <div className="stage-foot__actions">
            {(phase === "wrapped" || phase === "untying") && (
              <button className="link-button" onClick={() => parcel.current?.autoUntie()}>
                untie it for me
              </button>
            )}
            {phase === "tearing" && (
              <button className="link-button" onClick={() => parcel.current?.autoTear()}>
                tear it for me
              </button>
            )}
          </div>
        )}
      </div>

      {open && (
        <section className="reveal" ref={reveal} aria-live="polite">
          <div className="reveal__thing">
            <Thing item={item} size={150} lazy={false} />
          </div>
          <div className="reveal__body">
            <p className="eyebrow">{tag.from ? `${tag.from} picked you a ${one}` : `A ${one}, for you`}</p>
            <h2>{item.title}</h2>
            <p className="reveal__by">
              {item.creator}
              {item.year ? ` · ${item.year}` : ""}
            </p>
            {tag.note && (
              <figure className="reveal__note">
                <blockquote>{tag.note}</blockquote>
                {tag.from && <figcaption>{tag.from}</figcaption>}
              </figure>
            )}
            {!tag.note && item.note && (
              <figure className="talker">
                <blockquote>{item.note}</blockquote>
                <figcaption>from the shop</figcaption>
              </figure>
            )}
            <ul className="where">
              {whereToGet(item).map((w) => (
                <li key={w.href}>
                  <a href={w.href} target="_blank" rel="noreferrer">
                    {w.label} ↗
                  </a>
                </li>
              ))}
            </ul>
            <div className="reveal__actions">
              <a className="primary" href="/" onClick={onLink}>
                Wrap one back
              </a>
              <button className="link-button" onClick={() => parcel.current?.rewrap()}>
                wrap it up again
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
