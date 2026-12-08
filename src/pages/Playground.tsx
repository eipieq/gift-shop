// Dev-only component design playground (/playground): compare variants of the
// search pill, Otto assistant, and Choosing Keeping × Rough Trade tokens live.
import { useState } from "react";
import FindForm, { type FindVariant } from "../components/FindForm.tsx";
import Clerk, { type ClerkVariant } from "../components/Clerk.tsx";
import { onLink } from "../router.ts";

type Tab = "all" | "search" | "otto" | "tokens";
type Surface = "paper" | "warm" | "white";
type Width = "100%" | "768px" | "390px";

const SURFACES: { id: Surface; label: string; bg: string }[] = [
  { id: "paper", label: "CK Paper", bg: "var(--paper)" },
  { id: "warm", label: "CK Warm", bg: "var(--paper-warm)" },
  { id: "white", label: "White", bg: "#ffffff" },
];

const SEARCH_VARIANTS: { id: FindVariant; title: string; note: string }[] = [
  { id: "default", title: "A · Presents Peeking (Active on Home)", note: "Hover or focus the pill and three wrapped gifts spring up over the top rim. Choosing Keeping paper fill, APOLLO navy CTA." },
  { id: "corner", title: "B · Relief Pill + Inline Present", note: "Choosing Keeping relief surface (#ECE6D9) with a resting gift emblem inside the pill and olive-charcoal button." },
  { id: "crisp", title: "C · Rough Trade Outline × Holiday CTA", note: "2px navy border with slight graphic offset shadow, hover presents above, and holiday red search pill button." },
];

const OTTO_VARIANTS: { id: ClerkVariant; title: string; note: string }[] = [
  { id: "dock", title: "A · Frosted Bottom Dock (Active on Home)", note: "Otto multiplied onto warm paper, docked frosted-glass shelf at bottom with pill suggestions and pill input." },
  { id: "floating", title: "B · Floating Glass Capsule", note: "Inset floating frosted card hovering 14px off the bottom edge so more of Otto's illustration peeks around it." },
  { id: "editorial", title: "C · Print Hairline Counter", note: "Zero blur, crisp Choosing Keeping hairline rule dividing Otto's portrait from an archival light-paper tray." },
];

const TOKENS = [
  { name: "--paper", hex: "#f8f3ea", role: "Primary ground (Choosing Keeping)" },
  { name: "--paper-warm", hex: "#f2e8d7", role: "Warm editorial band" },
  { name: "--paper-light", hex: "#fbf9f5", role: "Inputs & elevated pills" },
  { name: "--paper-relief", hex: "#ece6d9", role: "Recessed pills & soft fills" },
  { name: "--rule", hex: "#e2dacb", role: "1px hairline dividers" },
  { name: "--ink", hex: "#272c24", role: "Primary archival ink" },
  { name: "--ink-2", hex: "#5d6156", role: "Secondary copy" },
  { name: "--board", hex: "#16284a", role: "APOLLO navy CTA & sign" },
  { name: "--gilt", hex: "#cfae62", role: "Sign gilt shade" },
  { name: "--red", hex: "#b3242f", role: "Holiday stripe accent" },
];

export default function Playground() {
  const [tab, setTab] = useState<Tab>("all");
  const [surface, setSurface] = useState<Surface>("paper");
  const [width, setWidth] = useState<Width>("100%");
  const [lastQuery, setLastQuery] = useState("");

  const bg = SURFACES.find((s) => s.id === surface)!.bg;

  return (
    <div className="pg" style={{ background: bg }}>
      <header className="pg__bar">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a href="/" onClick={onLink} style={{ color: "var(--vellum)", textDecoration: "none", font: "400 20px/1 var(--serif)", letterSpacing: "0.06em" }}>
            APOLLO
          </a>
          <span className="pg__sub">Design Playground</span>
          <a href="/playground/search" onClick={onLink} className="pg__sub">
            Search lab
          </a>
        </div>

        <div className="pg__tabs" role="group" aria-label="Component section">
          {([["all", "All"], ["search", "Search"], ["otto", "Otto"], ["tokens", "Tokens"]] as [Tab, string][]).map(([t, label]) => (
            <button key={t} type="button" className="pg__tab" aria-pressed={tab === t} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </div>

        <div className="pg__tabs" role="group" aria-label="Surface and viewport">
          {SURFACES.map((s) => (
            <button key={s.id} type="button" className="pg__tab" aria-pressed={surface === s.id} onClick={() => setSurface(s.id)}>
              {s.label}
            </button>
          ))}
          {(["100%", "768px", "390px"] as Width[]).map((w) => (
            <button key={w} type="button" className="pg__tab" aria-pressed={width === w} onClick={() => setWidth(w)}>
              {w === "100%" ? "Full" : w}
            </button>
          ))}
        </div>
      </header>

      <main className="pg__body">
        <div className="pg__frame" style={{ maxWidth: width }}>
          {(tab === "all" || tab === "search") && (
            <section className="pg__section">
              <div className="section-head section-head--strong">
                <h1 className="editorial-h2">Search Pill + Hover Presents</h1>
                {lastQuery && <span className="pg__title">Submitted: “{lastQuery}”</span>}
              </div>

              <div className="pg__grid pg__grid--wide">
                {SEARCH_VARIANTS.map((v) => (
                  <div key={v.id} className="pg__card" style={{ background: bg }}>
                    <div>
                      <p className="pg__title">{v.title}</p>
                      <p style={{ margin: "6px 0 0", font: "400 13px/1.45 var(--sans)", color: "var(--ink-2)" }}>{v.note}</p>
                    </div>
                    <FindForm variant={v.id} align="left" onSubmitQuery={setLastQuery} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {(tab === "all" || tab === "otto") && (
            <section className="pg__section">
              <div className="section-head section-head--strong">
                <h2 className="editorial-h2">Otto · Character Frame &amp; Frosted Pill Dock</h2>
              </div>

              <div className="pg__grid">
                {OTTO_VARIANTS.map((v) => (
                  <div key={v.id} className="pg__card" style={{ background: bg }}>
                    <div>
                      <p className="pg__title">{v.title}</p>
                      <p style={{ margin: "6px 0 0", font: "400 13px/1.45 var(--sans)", color: "var(--ink-2)" }}>{v.note}</p>
                    </div>
                    <Clerk variant={v.id} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {(tab === "all" || tab === "tokens") && (
            <section className="pg__section">
              <div className="section-head section-head--strong">
                <h2 className="editorial-h2">Theme Tokens &amp; Typography</h2>
              </div>
              <div className="pg__swatches">
                {TOKENS.map((t) => (
                  <div key={t.name} className="pg__swatch">
                    <div className="pg__swatch-fill" style={{ background: t.hex }} />
                    <div className="pg__swatch-meta">
                      <strong>{t.name}</strong>
                      <div style={{ color: "var(--ink-2)" }}>{t.hex}</div>
                      <div style={{ color: "var(--ink-3)", fontSize: 11 }}>{t.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
