import { useEffect, useRef } from "react";
import { Parcel, type Design, type Phase, type Sound } from "../wrap/parcel.ts";
import { art, type Item } from "../catalogue.ts";
import { play } from "../wrap/sound.ts";

let fontsReady: Promise<unknown> | null = null;
const loadFonts = () =>
  (fontsReady ??= Promise.all([
    document.fonts.load('24px "Caveat"'),
    document.fonts.load('24px "Tilt Neon"'),
  ]).catch(() => null));

type Props = {
  item: Pick<Item, "aisle" | "aspect" | "art" | "title" | "creator">;
  design: Design;
  mode: "edit" | "open" | "static";
  label: string;
  onDesign?: (d: Design) => void;
  onPhase?: (p: Phase) => void;
  onHint?: (h: string) => void;
  onReady?: (p: Parcel) => void;
  sound?: boolean;
  className?: string;
};

// The wrapped gift on a canvas that fills its box.
export default function ParcelView({ item, design, mode, label, onDesign, onPhase, onHint, onReady, sound = true, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const parcel = useRef<Parcel | null>(null);
  const handlers = useRef({ onDesign, onPhase, onHint, sound });
  handlers.current = { onDesign, onPhase, onHint, sound };

  useEffect(() => {
    const p = new Parcel(canvas.current!, {
      medium: item.aisle,
      aspect: item.aspect,
      cover: item.art ? art(item, 900) : null,
      title: item.title,
      creator: item.creator,
      design,
      mode,
      onDesign: (d) => handlers.current.onDesign?.(d),
      onPhase: (ph) => handlers.current.onPhase?.(ph),
      onHint: (h) => handlers.current.onHint?.(h),
      onSound: (s: Sound, k?: number) => handlers.current.sound && play(s, k),
    });
    parcel.current = p;
    const size = () => {
      const r = box.current!.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) p.resize(r.width, r.height);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(box.current!);
    loadFonts().then(size);
    onReady?.(p);
    if (import.meta.env.DEV || location.search.includes("debug")) (window as unknown as { __parcel: Parcel }).__parcel = p;
    return () => {
      ro.disconnect();
      p.destroy();
      parcel.current = null;
    };
    // a new item or mode means a new parcel; design changes are pushed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.art, item.aisle, item.aspect, mode]);

  useEffect(() => {
    parcel.current?.setDesign(design);
  }, [design]);

  return (
    <div ref={box} className={`parcel-view ${className ?? ""}`}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}
