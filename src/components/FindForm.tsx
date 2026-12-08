import { useEffect, useId, useState } from "react";
import { Search } from "lucide-react";
import { navigate } from "../router.ts";

export type FindVariant = "default" | "corner" | "crisp";

// Tiny wrapped gift illustrations in APOLLO's palette (holiday red, navy, pine, gilt)
// that peek up behind the search pill when you hover or focus it.
export function PresentSvg({ body, lid, ribbon, w, h }: { body: string; lid: string; ribbon: string; w: number; h: number }) {
  return (
    <svg width={w} height={h} viewBox="0 0 48 44" fill="none" aria-hidden="true">
      {/* bow loops */}
      <path d="M24 12C19 5 12 6 13 11C14 14 20 13 24 12Z" fill={ribbon} />
      <path d="M24 12C29 5 36 6 35 11C34 14 28 13 24 12Z" fill={ribbon} />
      {/* lid */}
      <rect x="4" y="12" width="40" height="8" rx="2" fill={lid} />
      {/* box body */}
      <rect x="7" y="20" width="34" height="22" rx="2" fill={body} />
      {/* vertical ribbon */}
      <rect x="21" y="12" width="6" height="30" fill={ribbon} />
      {/* knot */}
      <circle cx="24" cy="12" r="3" fill={ribbon} />
      {/* lid shadow */}
      <rect x="7" y="20" width="34" height="2" fill="rgba(22,40,74,0.14)" />
    </svg>
  );
}

// One pill for both: a title to search for, or a link from a shop.
export default function FindForm({
  initial = "",
  align = "left",
  variant = "default",
  onSubmitQuery,
}: {
  initial?: string;
  align?: "left" | "center";
  variant?: FindVariant;
  onSubmitQuery?: (q: string) => void;
}) {
  const [q, setQ] = useState(initial);
  const help = useId();
  useEffect(() => setQ(initial), [initial]);

  const cls = variant === "default" ? "pill-search" : `pill-search pill-search--${variant}`;

  return (
    <form
      className={cls}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (v.length < 2) return;
        if (onSubmitQuery) onSubmitQuery(v);
        else navigate(`/find?q=${encodeURIComponent(v)}`);
      }}
    >
      <div className="pill-search__stage">
        {variant !== "corner" && (
          <div className="pill-search__gifts" aria-hidden="true">
            <span className="pill-search__gift pill-search__gift--1">
              <PresentSvg body="#b3242f" lid="#c72d39" ribbon="#e8c872" w={42} h={38} />
            </span>
            <span className="pill-search__gift pill-search__gift--2">
              <PresentSvg body="#16284a" lid="#1f3763" ribbon="#f3ebd6" w={48} h={44} />
            </span>
            <span className="pill-search__gift pill-search__gift--3">
              <PresentSvg body="#2f5d44" lid="#3a7153" ribbon="#d43945" w={44} h={40} />
            </span>
          </div>
        )}

        <div className="pill-search__bar">
          {variant === "corner" && (
            <span className="pill-search__inline-gift" aria-hidden="true">
              <PresentSvg body="#b3242f" lid="#c72d39" ribbon="#e8c872" w={26} h={24} />
            </span>
          )}
          <input
            className="pill-search__input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a title or paste a link"
            aria-label="Search a title or paste a link"
            aria-describedby={help}
          />
          <button type="submit" className="pill-search__btn">
            <Search size={16} aria-hidden="true" />
            <span>Find</span>
          </button>
        </div>
      </div>

      <p id={help} className="pill-search__hint" style={{ textAlign: align }}>
        Paste a link from Amazon, Apple, Spotify, MUBI, Goodreads or Letterboxd
      </p>
    </form>
  );
}
