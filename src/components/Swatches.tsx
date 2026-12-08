import { useEffect, useRef } from "react";
import { paperById } from "../wrap/papers.ts";
import { stickerCanvas, type StickerId } from "../wrap/stickers.ts";
import { seeded } from "../wrap/rand.ts";

function useCanvas(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, dpr: number) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    const run = () => paint(ctx, dpr);
    run();
    // papers with lettering need their font
    document.fonts?.ready.then(() => {
      ctx.clearRect(0, 0, c.width, c.height);
      run();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

export function PaperSwatch({ id, size = 52 }: { id: string; size?: number }) {
  const ref = useCanvas(size, size, (ctx, dpr) => paperById(id).draw(ctx, size * dpr, size * dpr, 0.62 * dpr, seeded(42)), [id, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function StickerSwatch({ id, size = 46 }: { id: StickerId; size?: number }) {
  const ref = useCanvas(
    size,
    size,
    (ctx, dpr) => {
      const art = stickerCanvas(id, size * dpr * 0.78);
      const k = Math.min(1, (size * dpr) / art.width);
      ctx.drawImage(art, (size * dpr - art.width * k) / 2, (size * dpr - art.height * k) / 2, art.width * k, art.height * k);
    },
    [id, size],
  );
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}
