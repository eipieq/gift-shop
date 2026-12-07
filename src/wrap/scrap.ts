// Torn-off paper: crumpled scraps that land on the table beside the gift.
import { makeCanvas, seeded, range } from "./rand.ts";

export type Scrap = {
  flat: HTMLCanvasElement; // the piece as it came away, before it crumples
  crumpled: HTMLCanvasElement;
  fw: number; // flat size, device px
  fh: number;
  x0: number; // where it starts, parcel units (centre)
  y0: number;
  r0: number;
  x1: number; // where it comes to rest
  y1: number;
  r1: number;
  t: number; // 0..1 from torn to resting
  delay: number; // seconds before it moves
  dur: number;
  leave: boolean; // no room on the table: keeps going off the edge and fades
  life: number;
};

// Squash a torn piece and break it into lit facets, with some of the plain side
// folded over: a crumpled scrap. `src` is the piece, print side up.
export function crumple(src: HTMLCanvasElement, back: string, seed: number, u: number, sx = 0.6, sy = 0.82): HTMLCanvasElement {
  const r = seeded(seed);
  const pad = Math.ceil(3 * u);
  const w = Math.max(2, Math.round(src.width * sx)), h = Math.max(2, Math.round(src.height * sy));
  const c = makeCanvas(w + pad * 2, h + pad * 2);
  const ctx = c.getContext("2d")!;
  ctx.translate(pad, pad);
  ctx.drawImage(src, 0, 0, w, h);

  // facets: a jittered grid, each cell split into two triangles
  const cols = Math.max(3, Math.round(w / (32 * u))), rows = Math.max(2, Math.round(h / (30 * u)));
  const P: [number, number][][] = [];
  for (let j = 0; j <= rows; j++) {
    P.push([]);
    for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows;
      const jx = edge ? 0 : (r() - 0.5) * (w / cols) * 0.7, jy = edge ? 0 : (r() - 0.5) * (h / rows) * 0.7;
      P[j].push([(i / cols) * w + jx, (j / rows) * h + jy]);
    }
  }
  ctx.globalCompositeOperation = "source-atop";
  const tris: [number, number][][] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = P[j][i], b = P[j][i + 1], cc = P[j + 1][i + 1], d = P[j + 1][i];
      if ((i + j) % 2) tris.push([a, b, cc], [a, cc, d]);
      else tris.push([a, b, d], [b, cc, d]);
    }
  for (const t of tris) {
    ctx.beginPath();
    ctx.moveTo(...t[0]);
    ctx.lineTo(...t[1]);
    ctx.lineTo(...t[2]);
    ctx.closePath();
    if (r() < 0.22) {
      // folded over: the plain side shows
      ctx.fillStyle = back;
      ctx.globalAlpha = 0.94;
      ctx.fill();
    }
    const v = range(r, -0.22, 0.16);
    ctx.globalAlpha = 1;
    ctx.fillStyle = v < 0 ? `rgba(40,25,10,${-v})` : `rgba(255,255,255,${v})`;
    ctx.fill();
  }
  // creases along some facet edges: a light side and a dark side
  ctx.lineWidth = Math.max(0.6, 0.6 * u);
  for (const t of tris) {
    if (r() < 0.6) continue;
    const [p, q] = [t[0], t[1]];
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
    ctx.strokeStyle = "rgba(30,15,5,0.22)";
    ctx.beginPath();
    ctx.moveTo(p[0] + 0.8 * u, p[1] + 0.8 * u);
    ctx.lineTo(q[0] + 0.8 * u, q[1] + 0.8 * u);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  return c;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function stepScrap(s: Scrap, dt: number) {
  if (s.delay > 0) {
    s.delay -= dt;
    return true;
  }
  if (s.t < 1) {
    s.t = Math.min(1, s.t + dt / s.dur);
    return true;
  }
  if (s.leave && s.life > 0) {
    s.life -= dt / 0.6;
    return true;
  }
  return false;
}

export function drawScrap(ctx: CanvasRenderingContext2D, s: Scrap, u: number) {
  const k = ease(s.t);
  const crumple = Math.min(1, s.t / 0.45);
  const x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 + (s.y1 - s.y0) * k;
  const lift = Math.sin(Math.PI * Math.min(1, s.t * 1.1)); // up off the paper and down again
  const rot = s.r0 + (s.r1 - s.r0) * k;
  // the box shrinks from the flat piece to the crumpled one
  const bw = s.fw + (s.crumpled.width - s.fw) * ease(crumple), bh = s.fh + (s.crumpled.height - s.fh) * ease(crumple);
  ctx.save();
  ctx.globalAlpha = s.leave ? Math.max(0, s.life) : 1;
  ctx.translate(x * u, y * u);
  ctx.rotate(rot);
  ctx.scale(1 + lift * 0.06, 1 + lift * 0.06);
  ctx.shadowColor = "rgba(30,15,5,0.32)";
  ctx.shadowBlur = (6 + lift * 14) * u;
  ctx.shadowOffsetX = (2 + lift * 8) * u;
  ctx.shadowOffsetY = (4 + lift * 14) * u;
  if (crumple < 1) {
    ctx.globalAlpha *= 1;
    ctx.drawImage(s.flat, -bw / 2, -bh / 2, bw, bh);
    ctx.shadowColor = "transparent";
    ctx.globalAlpha = (s.leave ? Math.max(0, s.life) : 1) * crumple;
  }
  ctx.drawImage(s.crumpled, -bw / 2, -bh / 2, bw, bh);
  ctx.restore();
}
