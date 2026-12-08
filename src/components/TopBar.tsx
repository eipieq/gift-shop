import { Fragment } from "react";
import { AISLES } from "../catalogue.ts";
import { onLink } from "../router.ts";

// The sign, small and in one row.
export default function TopBar({ current }: { current?: string }) {
  return (
    <header className="topbar">
      <a className="topbar__home" href="/" onClick={onLink} aria-label="APOLLO, the shop front">
        <span className="topbar__mark">APOLLO</span>
      </a>
      <nav className="topbar__aisles" aria-label="Aisles">
        {AISLES.map((a, i) => (
          <Fragment key={a.id}>
            {i > 0 && <span aria-hidden="true">·</span>}
            <a href={`/${a.id === "music" ? "records" : a.id}`} onClick={onLink} aria-current={current === a.id ? "page" : undefined}>
              {a.name}
            </a>
          </Fragment>
        ))}
      </nav>
    </header>
  );
}
