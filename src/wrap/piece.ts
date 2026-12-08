// Torn pieces of paper as 3D sheets: a grid over the piece's shape that can
// peel back over a curl while it's pulled, then crumple along a few folds and
// land somewhere.
//
// A piece has its own material frame (mx along its length, my across, parcel
// units); its texture covers mx in [x0, x0 + w/su] and my in [y0, y0 + h/su].
import { seeded, range, makeCanvas } from "./rand.ts";
import type { Mesh } from "./gl.ts";

type Pt = [number, number];
export const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeInOut = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export type Grid = { mx: Float32Array; my: Float32Array; uv: Float32Array; idx: Uint32Array; n: number };

// A grid over the opaque part of a piece's texture, `cell` units apart.
export function gridFor(tex: HTMLCanvasElement, su: number, x0: number, y0: number, cell: number): Grid {
  const W = tex.width / su, H = tex.height / su;
  const cols = Math.max(1, Math.ceil(W / cell)), rows = Math.max(1, Math.ceil(H / cell));
  // which cells have any paper in them, from a tiny copy of the texture
  const m = makeCanvas(cols, rows);
  const mc = m.getContext("2d", { willReadFrequently: true })!;
  mc.imageSmoothingQuality = "high";
  mc.drawImage(tex, 0, 0, cols, rows);
  const a = mc.getImageData(0, 0, cols, rows).data;
  const keep = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      let any = false;
      for (let dj = -1; dj <= 1 && !any; dj++)
        for (let di = -1; di <= 1 && !any; di++) {
          const ii = i + di, jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < cols && jj < rows && a[(jj * cols + ii) * 4 + 3] > 2) any = true;
        }
      keep[j * cols + i] = any ? 1 : 0;
    }
  const vid = new Int32Array((cols + 1) * (rows + 1)).fill(-1);
  const mx: number[] = [], my: number[] = [], uv: number[] = [], idx: number[] = [];
  const v = (i: number, j: number) => {
    const k = j * (cols + 1) + i;
    if (vid[k] < 0) {
      vid[k] = mx.length;
      const x = Math.min(W, i * cell), y = Math.min(H, j * cell);
      mx.push(x0 + x);
      my.push(y0 + y);
      uv.push(x / W, y / H);
    }
    return vid[k];
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!keep[j * cols + i]) continue;
      const a0 = v(i, j), b = v(i, j + 1), c = v(i + 1, j), d = v(i + 1, j + 1);
      idx.push(a0, b, c, c, b, d);
    }
  return { mx: Float32Array.from(mx), my: Float32Array.from(my), uv: Float32Array.from(uv), idx: Uint32Array.from(idx), n: mx.length };
}

// ------------------------------------------------------------------ peeling
// The strip being pulled, in its own frame (t along the pull from where it
// started, w across): torn free up to tF, it rolls over a curl of radius R and
// lies back towards the pointer, plain side up, lifting and twisting a little
// towards the loose end.
export type Peel = { s: Pt; d: Pt; tF: number; R: number; x0: number; H: number; texW: number; lift: number; twist: number; cup: number };

export function peelAt(p: Peel, t: number, w: number, out: Float32Array, o: number) {
  const { tF, R } = p;
  let X: number, Y = w, Z: number;
  const top = tF - Math.PI * R;
  if (t >= top) {
    const f = (tF - Math.min(tF, t)) / R;
    X = tF - R * Math.sin(f);
    Z = R * (1 - Math.cos(f));
  } else {
    const q = top - t, k = q / Math.max(1, top - p.x0);
    X = tF + q;
    const tw = p.twist * Math.pow(k, 1.5);
    Y = w * Math.cos(tw);
    Z = 2 * R + p.lift * k * k + w * Math.sin(tw) + p.cup * (w / p.H) * (w / p.H) * k;
  }
  const nx = -p.d[1], ny = p.d[0];
  out[o] = p.s[0] + p.d[0] * X + nx * Y;
  out[o + 1] = p.s[1] + p.d[1] * X + ny * Y;
  out[o + 2] = Z;
}

// The whole torn-off part of the strip, finely around the curl.
export function peelMesh(p: Peel): Mesh {
  const ts: number[] = [];
  const top = p.tF - Math.PI * p.R;
  const nFlat = Math.max(1, Math.ceil((top - p.x0) / 6));
  for (let i = 0; i < nFlat; i++) ts.push(p.x0 + ((top - p.x0) * i) / nFlat);
  const nCurl = 18;
  for (let i = 0; i <= nCurl; i++) ts.push(top + ((p.tF - top) * i) / nCurl);
  const rows = Math.ceil((2 * p.H) / 6);
  const cols = ts.length;
  const pos = new Float32Array(cols * (rows + 1) * 3);
  const uv = new Float32Array(cols * (rows + 1) * 2);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j <= rows; j++) {
      const k = i * (rows + 1) + j;
      const w = -p.H + (2 * p.H * j) / rows;
      peelAt(p, ts[i], w, pos, k * 3);
      uv[k * 2] = (ts[i] - p.x0) / p.texW;
      uv[k * 2 + 1] = j / rows;
    }
  const idx = new Uint32Array((cols - 1) * rows * 6);
  let q = 0;
  for (let i = 0; i < cols - 1; i++)
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j, b = a + 1, c = a + rows + 1, d = c + 1;
      idx[q++] = a;
      idx[q++] = b;
      idx[q++] = c;
      idx[q++] = c;
      idx[q++] = b;
      idx[q++] = d;
    }
  return { pos, uv, idx };
}

// ------------------------------------------------------------------ crumpling
// Folds across the piece, worked outwards from a middle panel each way, so no
// two creases cross and every fold is a clean hinge: an accordion of flat
// panels at odd angles, like a strip of paper scrunched in a fist.
type Crease = { a: Pt; b: Pt; angle: number; delay: number; beyond: Uint8Array };

export class Crumple {
  readonly n: number;
  private base: Float32Array;
  private chains: Crease[][] = [];
  private tilt: { ax: number; ay: number; ang: number };
  zoff = 0; // lifts the finished shape so it rests on the surface
  size = 0; // rough width of the finished shape
  cx = 0; // the middle of the piece, in its material frame
  cy = 0;

  constructor(g: Grid, seed: number) {
    const r = seeded(seed);
    this.n = g.n;
    let cx = 0, cy = 0;
    for (let i = 0; i < g.n; i++) {
      cx += g.mx[i];
      cy += g.my[i];
    }
    cx /= Math.max(1, g.n);
    cy /= Math.max(1, g.n);
    this.cx = cx;
    this.cy = cy;
    let xa = Infinity, xb = -Infinity, hh = 0;
    for (let i = 0; i < g.n; i++) {
      xa = Math.min(xa, g.mx[i]);
      xb = Math.max(xb, g.mx[i]);
      hh = Math.max(hh, Math.abs(g.my[i] - cy));
    }
    this.base = new Float32Array(g.n * 3);
    for (let i = 0; i < g.n; i++) {
      this.base[i * 3] = g.mx[i] - cx;
      this.base[i * 3 + 1] = g.my[i] - cy;
    }
    // panels about as long as the piece is wide: a loose scrunch, not a fan
    const span = Math.max(28, Math.min(70, hh * 1.0));
    const mid = cx + range(r, -0.15, 0.15) * span;
    let first: { x: number; tt: number } | null = null;
    for (const dir of [1, -1]) {
      const chain: Crease[] = [];
      let x = mid + dir * span * range(r, 0.35, 0.6);
      // the other way starts against the first crease on this side
      let prev: { x: number; tt: number } | null = dir > 0 ? null : first;
      let sign = r() < 0.5 ? 1 : -1;
      const end = dir > 0 ? xb : xa;
      while (dir * (end - x) > span * 0.3) {
        // tilt from straight across, kept small enough that creases never meet
        const gap = prev ? Math.abs(x - prev.x) : span;
        const lim = Math.min(0.75, (0.7 * gap) / (1.2 * Math.max(1, hh)));
        const base = prev ? prev.tt : 0;
        let tt = Math.tan(range(r, -0.65, 0.65));
        tt = Math.max(base - lim, Math.min(base + lim, tt));
        prev = { x, tt };
        if (dir > 0 && !chain.length) first = prev;
        // the crease line, through (x, cy), running across
        const a: Pt = [x - cx + tt * -hh * 1.2, -hh * 1.2];
        const b: Pt = [x - cx + tt * hh * 1.2, hh * 1.2];
        const beyond = new Uint8Array(g.n);
        for (let i = 0; i < g.n; i++) {
          const px = this.base[i * 3], py = this.base[i * 3 + 1];
          const lx = a[0] + (b[0] - a[0]) * ((py - a[1]) / (b[1] - a[1]));
          beyond[i] = dir * (px - lx) > 0 ? 1 : 0;
        }
        const angle = sign * range(r, 0.9, 2.3);
        sign = r() < 0.75 ? -sign : sign;
        chain.push({ a, b, angle, delay: chain.length * 0.12 + range(r, 0, 0.08), beyond });
        x += dir * span * range(r, 0.65, 1.0);
      }
      this.chains.push(chain);
    }
    const ta = range(r, 0, Math.PI * 2);
    this.tilt = { ax: Math.cos(ta), ay: Math.sin(ta), ang: range(r, 0.08, 0.3) };
    const out = new Float32Array(g.n * 3);
    this.shape(1, out);
    let minZ = Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < g.n; i++) {
      minZ = Math.min(minZ, out[i * 3 + 2]);
      x0 = Math.min(x0, out[i * 3]);
      x1 = Math.max(x1, out[i * 3]);
      y0 = Math.min(y0, out[i * 3 + 1]);
      y1 = Math.max(y1, out[i * 3 + 1]);
    }
    this.zoff = -minZ;
    this.size = Math.max(x1 - x0, y1 - y0);
  }

  // The piece folded `k` of the way (0 flat, 1 crumpled), centred on its
  // middle, before it's placed.
  shape(k: number, out: Float32Array) {
    out.set(this.base);
    const tmp = [0, 0, 0];
    for (const chain of this.chains) {
      // crease ends move with the folds before them
      const ends = chain.map((c) => [c.a[0], c.a[1], 0, c.b[0], c.b[1], 0]);
      chain.forEach((c, i) => {
        const f = easeInOut((k - c.delay * 0.5) / Math.max(0.2, 1 - c.delay * 0.5));
        const th = c.angle * f;
        if (Math.abs(th) < 1e-4) return;
        const e = ends[i];
        let ux = e[3] - e[0], uy = e[4] - e[1], uz = e[5] - e[2];
        const L = Math.hypot(ux, uy, uz) || 1;
        ux /= L;
        uy /= L;
        uz /= L;
        const cs = Math.cos(th), sn = Math.sin(th), oc = 1 - cs;
        const m00 = cs + ux * ux * oc, m01 = ux * uy * oc - uz * sn, m02 = ux * uz * oc + uy * sn;
        const m10 = uy * ux * oc + uz * sn, m11 = cs + uy * uy * oc, m12 = uy * uz * oc - ux * sn;
        const m20 = uz * ux * oc - uy * sn, m21 = uz * uy * oc + ux * sn, m22 = cs + uz * uz * oc;
        const rot = (x: number, y: number, z: number) => {
          const px = x - e[0], py = y - e[1], pz = z - e[2];
          tmp[0] = e[0] + m00 * px + m01 * py + m02 * pz;
          tmp[1] = e[1] + m10 * px + m11 * py + m12 * pz;
          tmp[2] = e[2] + m20 * px + m21 * py + m22 * pz;
        };
        const bey = c.beyond;
        for (let v = 0; v < this.n; v++) {
          if (!bey[v]) continue;
          const o = v * 3;
          rot(out[o], out[o + 1], out[o + 2]);
          out[o] = tmp[0];
          out[o + 1] = tmp[1];
          out[o + 2] = tmp[2];
        }
        for (let j = i + 1; j < chain.length; j++) {
          const q = ends[j];
          rot(q[0], q[1], q[2]);
          q[0] = tmp[0];
          q[1] = tmp[1];
          q[2] = tmp[2];
          rot(q[3], q[4], q[5]);
          q[3] = tmp[0];
          q[4] = tmp[1];
          q[5] = tmp[2];
        }
      });
    }
    // tip the whole thing a little, as it'd sit on its folds
    const { ax, ay } = this.tilt;
    const th = this.tilt.ang * easeInOut(k);
    if (th > 1e-4) {
      const cs = Math.cos(th), sn = Math.sin(th), oc = 1 - cs;
      for (let v = 0; v < this.n; v++) {
        const o = v * 3;
        const x = out[o], y = out[o + 1], z = out[o + 2];
        out[o] = (cs + ax * ax * oc) * x + ax * ay * oc * y + ay * sn * z;
        out[o + 1] = ay * ax * oc * x + (cs + ay * ay * oc) * y - ax * sn * z;
        out[o + 2] = -ay * sn * x + ax * sn * y + cs * z;
      }
    }
  }
}

// ------------------------------------------------------------------ scraps
export type Pose = { x: number; y: number; rot: number };

// A torn-off piece: it crumples where it came away, or flies off to the table.
export class Scrap3D {
  grid: Grid;
  crumple: Crumple;
  tex: HTMLCanvasElement;
  glTex: WebGLTexture | null = null;
  pos: Float32Array;
  private local: Float32Array;
  t = 0;
  // folding: from `foldFrom` to fully crumpled over `foldDur` seconds after `delay`
  delay = 0;
  foldFrom = 0;
  foldDur = 0.22;
  // where it is: `from` to `to` over `moveDur` (a flight), with a hop of `hop` units
  from: Pose;
  to: Pose;
  moveDur = 0;
  hop = 0;
  // where each point started (the pulled strip, as it was let go), blended away quickly
  start: Float32Array | null = null;
  startDur = 0.12;
  settled = false;

  constructor(tex: HTMLCanvasElement, grid: Grid, seed: number, at: Pose) {
    this.tex = tex;
    this.grid = grid;
    this.crumple = new Crumple(grid, seed);
    this.pos = new Float32Array(grid.n * 3);
    this.local = new Float32Array(grid.n * 3);
    this.from = { ...at };
    this.to = { ...at };
    this.update();
  }

  get mesh(): Mesh {
    return { pos: this.pos, uv: this.grid.uv, idx: this.grid.idx };
  }

  // Send it somewhere new (a toss onto the table).
  fly(to: Pose, dur: number, hop: number, delay = 0) {
    const now = this.pose();
    this.from = now;
    this.to = to;
    this.moveDur = dur;
    this.hop = hop;
    this.foldFrom = this.foldNow();
    this.delay = delay;
    this.start = null;
    this.t = 0;
    this.settled = false;
  }

  private foldNow() {
    return this.foldFrom + (1 - this.foldFrom) * ease((this.t - this.delay) / this.foldDur);
  }

  pose(): Pose {
    if (this.moveDur <= 0) return { ...this.to };
    const k = easeInOut((this.t - this.delay) / this.moveDur);
    return { x: this.from.x + (this.to.x - this.from.x) * k, y: this.from.y + (this.to.y - this.from.y) * k, rot: this.from.rot + (this.to.rot - this.from.rot) * k };
  }

  private lift() {
    if (this.moveDur <= 0) return 0;
    const k = Math.min(1, Math.max(0, (this.t - this.delay) / this.moveDur));
    return this.hop * Math.sin(Math.PI * k);
  }

  step(dt: number): boolean {
    if (this.settled) return false;
    this.t += dt;
    this.update();
    const end = this.delay + Math.max(this.foldDur, this.moveDur, this.start ? this.startDur : 0);
    if (this.t >= end) {
      this.settled = true;
      this.start = null;
      this.update();
    }
    return true;
  }

  update() {
    this.crumple.shape(this.foldNow(), this.local);
    const p = this.pose();
    const cs = Math.cos(p.rot), sn = Math.sin(p.rot);
    const z0 = this.crumple.zoff * Math.min(1, this.foldNow() * 1.5) + this.lift();
    const L = this.local, P = this.pos;
    const a = this.start ? ease(this.t / this.startDur) : 1;
    for (let v = 0; v < this.grid.n; v++) {
      const o = v * 3;
      const x = p.x + cs * L[o] - sn * L[o + 1], y = p.y + sn * L[o] + cs * L[o + 1], z = z0 + L[o + 2];
      if (this.start && a < 1) {
        const S = this.start;
        P[o] = S[o] + (x - S[o]) * a;
        P[o + 1] = S[o + 1] + (y - S[o + 1]) * a;
        P[o + 2] = S[o + 2] + (z - S[o + 2]) * a;
      } else {
        P[o] = x;
        P[o + 1] = y;
        P[o + 2] = z;
      }
    }
  }

  // Jump to the end.
  finish() {
    this.t = 1e3;
    this.start = null;
    this.settled = true;
    this.update();
  }

  // Height above the paper, for its shadow.
  height() {
    return this.crumple.zoff * 0.5 + this.lift();
  }
}
