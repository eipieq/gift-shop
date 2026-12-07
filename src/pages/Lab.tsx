// Dev-only page for looking at parcels in every state: /lab?s=pull|flap|torn|open
import ParcelView from "../components/ParcelView.tsx";
import { ITEMS } from "../catalogue.ts";
import type { Design } from "../wrap/parcel.ts";

const CASES: { item: string; design: Partial<Design> }[] = [
  { item: "b-small-things-like-these", design: { paper: "apollo", ribbon: "cranberry", tie: "cross", to: "Maya", from: "Sam", stickers: [{ id: "star", x: 0.78, y: 0.16, r: 12 }, { id: "stamp", x: 0.76, y: 0.82, r: -8 }] } },
  { item: "m-a-charlie-brown-christmas", design: { paper: "red-gingham", ribbon: "pine", tie: "cross", stickers: [{ id: "holly", x: 0.2, y: 0.8, r: 20 }] } },
  { item: "f-holdovers", design: { paper: "kraft-snow", ribbon: "baker", tie: "cross", to: "Dad", stickers: [{ id: "seal", x: 0.72, y: 0.78, r: 0 }] } },
  { item: "b-piranesi", design: { paper: "stars", ribbon: "gold", tie: "band", stickers: [{ id: "label", x: 0.5, y: 0.78, r: -6 }] } },
  { item: "m-rumours", design: { paper: "tartan", ribbon: "ivory", tie: "cross", stickers: [] } },
  { item: "f-paddington-2", design: { paper: "kraft", ribbon: "jute", tie: "cross", stickers: [{ id: "gingerbread", x: 0.25, y: 0.75, r: -10 }] } },
  { item: "b-night-circus", design: { paper: "sheet-music", ribbon: "velvet", tie: "cross", stickers: [{ id: "notes", x: 0.8, y: 0.2, r: 0 }] } },
  { item: "m-blue", design: { paper: "polka", ribbon: "check", tie: "band", stickers: [{ id: "candy", x: 0.2, y: 0.25, r: 0 }] } },
  { item: "f-elf", design: { paper: "holly", ribbon: "midnight", tie: "cross", stickers: [{ id: "tree", x: 0.75, y: 0.8, r: 0 }, { id: "snowflake", x: 0.22, y: 0.18, r: 0 }] } },
  { item: "b-circe", design: { paper: "gold", ribbon: "blush", tie: "cross", stickers: [{ id: "heart", x: 0.24, y: 0.82, r: -12 }] } },
  { item: "m-folklore", design: { paper: "candy", ribbon: "ivory", tie: "none", stickers: [{ id: "bauble", x: 0.7, y: 0.3, r: 0 }] } },
  { item: "b-polar-express", design: { paper: "green-gingham", ribbon: "cranberry", tie: "cross", stickers: [] } },
];

export default function Lab() {
  const params = new URLSearchParams(location.search);
  const state = params.get("s") as "pull" | "flap" | "torn" | "open" | null;
  const only = params.get("n");
  const cases = only ? CASES.slice(Number(only), Number(only) + 1) : CASES;
  return (
    <main className="lab" data-big={only ? "" : undefined}>
      {cases.map((c, i) => {
        const item = ITEMS[c.item];
        if (!item) return <p key={i}>missing {c.item}</p>;
        const design: Design = { paper: "apollo", ribbon: "cranberry", tie: "cross", stickers: [], to: "", from: "", seed: 11 + i, ...c.design };
        return (
          <div key={i} className="lab__cell">
            <ParcelView item={item} design={design} mode="open" label={item.title} sound={false} onReady={(p) => state && setTimeout(() => p.debug(state), 300)} />
            <small>
              {item.title} · {design.paper} · {design.ribbon} · {design.tie}
            </small>
          </div>
        );
      })}
    </main>
  );
}
