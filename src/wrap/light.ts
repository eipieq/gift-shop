// Light on wrapped paper: soft crinkles, a few sharp creases, the folds it came
// with, and the bevel where it rolls over the edges of what's inside. We build a
// height field, light it from the top left, and keep two maps: one to multiply
// (shadow) and one to screen (highlight). Built at half resolution; the light
// doesn't move, so it's computed once per parcel size.
import { seeded, range, valueNoise, makeCanvas } from "./rand.ts";

export type Finish = "matte" | "kraft" | "foil";
export type LightMaps = { shade: HTMLCanvasElement; glow: HTMLCanvasElement };

export const LIGHT = (() => {
  const l = [-0.42, -0.6, 0.68];
  const n = Math.hypot(l[0], l[1], l[2]);
  return [l[0] / n, l[1] / n, l[2] / n] as const;
})();

// Signed distance to a rounded rectangle (positive inside).
export function insideRoundRect(x: number, y: number, w: number, h: number, r: number) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r);
  const qy = Math.abs(y - h / 2) - (h / 2 - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  return -outside;
}

const cache = new Map<string, LightMaps>();

export function paperLight(o: {
  w: number;
  h: number;
  u: number;
  bevel: number; // in u
  radius: number; // in u
  seed: number;
  finish: Finish;
}): LightMaps {
  const key = `${Math.round(o.w)}x${Math.round(o.h)}|${o.u.toFixed(3)}|${o.bevel}|${o.radius}|${o.seed}|${o.finish}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const k = 0.5;
  const gw = Math.ceil(o.w * k) + 2, gh = Math.ceil(o.h * k) + 2;
  const u = o.u;
  const H = new Float32Array(gw * gh);
  const r = seeded(o.seed);
  const n1 = valueNoise(o.seed + 1), n2 = valueNoise(o.seed + 2), n3 = valueNoise(o.seed + 3);
  const amp = o.finish === "kraft" ? 1.25 : o.finish === "foil" ? 0.9 : 1;

  // Creases: short straight folds pressed into the paper while wrapping.
  type Crease = { cx: number; cy: number; dx: number; dy: number; L: number; a: number; s: number };
  const creases: Crease[] = [];
  const count = 5 + Math.floor(r() * 4);
  for (let i = 0; i < count; i++) {
    const ang = r() * Math.PI;
    creases.push({
      cx: r() * o.w,
      cy: r() * o.h,
      dx: Math.cos(ang),
      dy: Math.sin(ang),
      L: range(r, 24, 110) * u,
      a: (r() < 0.5 ? -1 : 1) * range(r, 0.18, 0.45) * u * amp,
      s: range(r, 2.2, 4.2) * u,
    });
  }
  // Folds from the roll: one long valley each way, slightly off centre.
  const folds = [
    { cx: o.w * range(r, 0.46, 0.54), cy: o.h / 2, dx: 0, dy: 1, L: o.h, a: -0.42 * u * amp, s: 1.3 * u },
    { cx: o.w / 2, cy: o.h * range(r, 0.47, 0.53), dx: 1, dy: 0, L: o.w, a: -0.32 * u * amp, s: 1.2 * u },
  ];

  const bev = o.bevel * u, rad = o.radius * u;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const x = (gx - 1) / k, y = (gy - 1) / k;
      let h =
        n1(x / (170 * u), y / (170 * u)) * 1.7 * u * amp +
        n2(x / (44 * u), y / (44 * u)) * 0.55 * u * amp +
        n3(x / (16 * u), y / (16 * u)) * 0.2 * u * amp;
      for (const c of [...creases, ...folds]) {
        const px = x - c.cx, py = y - c.cy;
        const t = px * c.dx + py * c.dy;
        if (t < -c.L || t > c.L) continue;
        const d = Math.abs(px * -c.dy + py * c.dx);
        if (d > c.s) continue;
        const fade = Math.cos((Math.PI / 2) * (t / c.L));
        const p = 1 - d / c.s;
        h += c.a * p * p * fade;
      }
      const d = insideRoundRect(x, y, o.w, o.h, rad);
      if (d < bev) {
        const t = 1 - Math.max(0, d) / bev;
        h -= bev * 0.5 * t * t;
      }
      H[gy * gw + gx] = h;
    }
  }

  const shade = makeCanvas(gw - 2, gh - 2), glow = makeCanvas(gw - 2, gh - 2);
  const sctx = shade.getContext("2d")!, gctx = glow.getContext("2d")!;
  const S = sctx.createImageData(gw - 2, gh - 2), G = gctx.createImageData(gw - 2, gh - 2);
  const [lx, ly, lz] = LIGHT;
  const hx = lx, hy = ly, hz = lz + 1;
  const hn = Math.hypot(hx, hy, hz);
  const specK = o.finish === "foil" ? 0.85 : o.finish === "kraft" ? 0.07 : 0.16;
  const specP = o.finish === "foil" ? 22 : 10;
  const flatSpec = Math.pow(hz / hn, specP);
  const step = 2 / k;
  for (let gy = 1; gy < gh - 1; gy++) {
    for (let gx = 1; gx < gw - 1; gx++) {
      const i = gy * gw + gx;
      const dx = (H[i + 1] - H[i - 1]) / step;
      const dy = (H[i + gw] - H[i - gw]) / step;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * inv, ny = -dy * inv, nz = inv;
      const lit = (nx * lx + ny * ly + nz * lz) / lz;
      const spec = Math.max(0, Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), specP) - flatSpec);
      // a little broad falloff across the sheet, brighter top-left
      const fx = (gx - 1) / (gw - 2), fy = (gy - 1) / (gh - 2);
      const broad = 1 - 0.07 * (fx * 0.6 + fy);
      const o4 = ((gy - 1) * (gw - 2) + (gx - 1)) * 4;
      const m = Math.max(0, Math.min(1, (lit < 1 ? 1 - Math.min(0.5, (1 - lit) * 0.85) : 1) * broad));
      S.data[o4] = 255 * Math.pow(m, 0.92);
      S.data[o4 + 1] = 255 * m;
      S.data[o4 + 2] = 255 * Math.pow(m, 1.12);
      S.data[o4 + 3] = 255;
      const sheen = 0.05 * Math.exp(-Math.pow((fx + fy - 0.62) / 0.22, 2));
      const g = Math.max(0, Math.min(1, (lit > 1 ? (lit - 1) * 0.75 : 0) + spec * specK + sheen));
      G.data[o4] = G.data[o4 + 1] = 255 * g;
      G.data[o4 + 2] = 255 * g * 0.96;
      G.data[o4 + 3] = 255;
    }
  }
  sctx.putImageData(S, 0, 0);
  gctx.putImageData(G, 0, 0);
  const maps = { shade, glow };
  if (cache.size > 12) cache.delete(cache.keys().next().value!);
  cache.set(key, maps);
  return maps;
}
