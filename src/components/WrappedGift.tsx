import type { CSSProperties, ReactNode } from "react";
import type { Aisle } from "../types.ts";
import { bowBySrc } from "../options.ts";

// The wrapped parcel. Its shape hints at what's inside:
// a book is a slim upright slab, a record a flat square, a film a wide box.
export default function WrappedGift({
  aisle,
  paper,
  bow,
  state = "wrapped",
  children,
  tag,
}: {
  aisle: Aisle;
  paper: string;
  bow: string;
  state?: "wrapped" | "opening" | "open";
  children?: ReactNode; // what's revealed inside when unwrapped
  tag?: ReactNode;
}) {
  const b = bowBySrc(bow);
  const style = { "--paper": `url("${paper}")`, "--ribbon": b.ribbon, "--rib-w": b.thin ? "5px" : "16px" } as CSSProperties;
  return (
    <div className={`parcel parcel--${aisle} is-${state}`} style={style}>
      {children && <div className="parcel__inside">{children}</div>}
      <div className="parcel__half parcel__half--left" />
      <div className="parcel__half parcel__half--right" />
      <div className="parcel__ribbon parcel__ribbon--v" />
      <div className="parcel__ribbon parcel__ribbon--h" />
      <img className="parcel__bow" src={b.src} alt="" draggable={false} />
      {tag && <div className="parcel__tag">{tag}</div>}
      <div className="parcel__shadow" />
    </div>
  );
}
