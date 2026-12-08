// Dev-only search bar lab (/playground/search): one live search bar with a knob for
// every design decision, shown in the real hero or on its own. Pick a preset, turn the
// knobs, then "Copy settings" to hand over the combination you like.
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { PresentSvg } from "../components/FindForm.tsx";
import { onLink } from "../router.ts";

type Settings = {
  shape: "pill" | "soft" | "sharp";
  size: "s" | "m" | "l" | "xl";
  fill: "light" | "relief" | "white" | "clear";
  edge: "hairline" | "strong" | "navy" | "offset" | "none" | "underline";
  button: "label" | "circle" | "ghost" | "red" | "none";
  icon: "on" | "off";
  gifts: "off" | "peek" | "rest";
  hint: "below" | "off";
  text: "15" | "16" | "18";
  context: "hero" | "bare";
  ground: "paper" | "warm" | "white" | "navy";
  width: "full" | "768" | "390";
  placeholder: string;
};

const PRESETS: Record<string, Settings> = {
  "Home now": { shape: "pill", size: "m", fill: "light", edge: "hairline", button: "label", icon: "off", gifts: "peek", hint: "below", text: "16", context: "hero", ground: "paper", width: "full", placeholder: "Search a title or paste a link" },
  "Radix ghost (last commit)": { shape: "soft", size: "s", fill: "white", edge: "hairline", button: "ghost", icon: "off", gifts: "off", hint: "below", text: "16", context: "hero", ground: "paper", width: "full", placeholder: "Search a title or paste a link" },
  "Print offset": { shape: "sharp", size: "l", fill: "light", edge: "offset", button: "label", icon: "on", gifts: "rest", hint: "below", text: "18", context: "hero", ground: "warm", width: "full", placeholder: "Search a title or paste a link" },
  "Quiet underline": { shape: "sharp", size: "l", fill: "clear", edge: "underline", button: "ghost", icon: "on", gifts: "off", hint: "off", text: "18", context: "hero", ground: "paper", width: "full", placeholder: "A title, or a link from a shop" },
  "Big circle": { shape: "pill", size: "xl", fill: "white", edge: "none", button: "circle", icon: "on", gifts: "peek", hint: "below", text: "18", context: "hero", ground: "warm", width: "full", placeholder: "Search a title or paste a link" },
};

const KNOBS: { key: Exclude<keyof Settings, "placeholder">; label: string; options: [string, string][] }[] = [
  { key: "shape", label: "Shape", options: [["pill", "Pill"], ["soft", "Soft"], ["sharp", "Sharp"]] },
  { key: "size", label: "Height", options: [["s", "44"], ["m", "52"], ["l", "60"], ["xl", "68"]] },
  { key: "text", label: "Text", options: [["15", "15"], ["16", "16"], ["18", "18"]] },
  { key: "fill", label: "Fill", options: [["light", "Light paper"], ["relief", "Relief"], ["white", "White"], ["clear", "Clear"]] },
  { key: "edge", label: "Edge", options: [["hairline", "Hairline"], ["strong", "Strong"], ["navy", "Ink 2px"], ["offset", "Offset"], ["none", "Shadow"], ["underline", "Underline"]] },
  { key: "button", label: "Button", options: [["label", "Primary + label"], ["circle", "Primary circle"], ["ghost", "Ghost icon"], ["red", "Red + label"], ["none", "None"]] },
  { key: "icon", label: "Lead icon", options: [["off", "Off"], ["on", "On"]] },
  { key: "gifts", label: "Presents", options: [["off", "Off"], ["peek", "Peek on hover"], ["rest", "Resting"]] },
  { key: "hint", label: "Hint", options: [["below", "Below"], ["off", "Off"]] },
  { key: "context", label: "Context", options: [["hero", "In the hero"], ["bare", "Bar only"]] },
  { key: "ground", label: "Ground", options: [["paper", "Paper"], ["warm", "Warm"], ["white", "White"], ["navy", "Navy"]] },
  { key: "width", label: "Viewport", options: [["full", "Full"], ["768", "768"], ["390", "390"]] },
];

const GROUND: Record<Settings["ground"], string> = { paper: "var(--paper)", warm: "var(--paper-warm)", white: "#fff", navy: "var(--board)" };
const KEY = "apollo.searchLab";

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved) return { ...PRESETS["Home now"], ...saved };
  } catch {}
  return PRESETS["Home now"];
}

export default function SearchLab() {
  const [s, setS] = useState<Settings>(load);
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState("");
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(s)), [s]);
  useEffect(() => {
    document.title = "Search lab · APOLLO";
  }, []);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const preset = Object.entries(PRESETS).find(([, p]) => JSON.stringify(p) === JSON.stringify(s))?.[0];

  return (
    <div className="slab">
      <header className="pg__bar">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a href="/" onClick={onLink} className="slab__home">
            APOLLO
          </a>
          <a href="/playground" onClick={onLink} className="pg__sub" style={{ textDecoration: "none" }}>
            Playground
          </a>
          <span className="pg__sub">/ Search lab</span>
        </div>
        <div className="pg__tabs" role="group" aria-label="Presets">
          {Object.keys(PRESETS).map((name) => (
            <button key={name} type="button" className="pg__tab" aria-pressed={preset === name} onClick={() => setS(PRESETS[name])}>
              {name}
            </button>
          ))}
        </div>
      </header>

      <div className="slab__layout">
        <aside className="slab__knobs" aria-label="Search bar settings">
          {KNOBS.map((k) => (
            <div key={k.key} className="slab__knob">
              <span className="slab__label">{k.label}</span>
              <div className="slab__seg" role="group" aria-label={k.label}>
                {k.options.map(([v, label]) => (
                  <button key={v} type="button" aria-pressed={s[k.key] === v} onClick={() => set(k.key, v as never)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <label className="slab__knob">
            <span className="slab__label">Placeholder</span>
            <input className="slab__text" value={s.placeholder} onChange={(e) => set("placeholder", e.target.value)} />
          </label>
          <button
            type="button"
            className="slab__copy"
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(s, null, 2));
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? "Copied" : "Copy settings"}
          </button>
        </aside>

        <main className="slab__stage" style={{ background: GROUND[s.ground] }}>
          <div className="slab__frame" style={{ maxWidth: s.width === "full" ? "100%" : `${s.width}px` }}>
            {s.context === "hero" ? (
              <section className="home-band home-band--hero" style={{ background: GROUND[s.ground], borderBottom: 0 }}>
                <div className="home-hero__inner">
                  <h2 className="hero-h1" style={s.ground === "navy" ? { color: "var(--vellum)" } : undefined}>
                    <span className="hero-h1__lead">Pick a gift for your friend</span> <span className="hero-h1__soft">and see how well you know them.</span>
                  </h2>
                  <LabBar s={s} onSubmit={setSent} />
                </div>
              </section>
            ) : (
              <div className="slab__bare">
                <LabBar s={s} onSubmit={setSent} />
              </div>
            )}
          </div>
          <p className="slab__sent">{sent ? `Submitted “${sent}”` : "Type and press Enter to try submitting."}</p>
        </main>
      </div>
    </div>
  );
}

// The bar itself: every knob becomes a data attribute that styles.css reads.
function LabBar({ s, onSubmit }: { s: Settings; onSubmit: (q: string) => void }) {
  const [q, setQ] = useState("");
  const labelled = s.button === "label" || s.button === "red";
  return (
    <form
      className="slab-bar"
      role="search"
      data-shape={s.shape}
      data-size={s.size}
      data-fill={s.fill}
      data-edge={s.edge}
      data-button={s.button}
      data-gifts={s.gifts}
      data-ground={s.ground}
      style={{ ["--slab-text" as string]: `${s.text}px` }}
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) onSubmit(q.trim());
      }}
    >
      <div className="slab-bar__stage">
        {s.gifts !== "off" && (
          <div className="slab-bar__gifts" aria-hidden="true">
            <span className="slab-bar__gift slab-bar__gift--1">
              <PresentSvg body="#b3242f" lid="#c72d39" ribbon="#e8c872" w={42} h={38} />
            </span>
            <span className="slab-bar__gift slab-bar__gift--2">
              <PresentSvg body="#16284a" lid="#1f3763" ribbon="#f3ebd6" w={48} h={44} />
            </span>
            <span className="slab-bar__gift slab-bar__gift--3">
              <PresentSvg body="#2f5d44" lid="#3a7153" ribbon="#d43945" w={44} h={40} />
            </span>
          </div>
        )}
        <div className="slab-bar__field">
          {s.icon === "on" && <Search className="slab-bar__lead" size={18} aria-hidden="true" />}
          <input
            className="slab-bar__input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={s.placeholder}
            aria-label={s.placeholder || "Search"}
          />
          {s.button !== "none" && (
            <button type="submit" className="slab-bar__btn" aria-label={labelled ? undefined : "Find"}>
              {!(labelled && s.icon === "on") && <Search size={s.button === "ghost" ? 18 : 16} aria-hidden="true" />}
              {labelled && <span>Find</span>}
            </button>
          )}
        </div>
      </div>
      {s.hint === "below" && <p className="slab-bar__hint">Paste a link from Amazon, Apple, Spotify, MUBI, Goodreads or Letterboxd</p>}
    </form>
  );
}
