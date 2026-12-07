// Ribbons, bows and the gift tag.
//
// Every piece of ribbon is a strip: points along a centre line, each with a width
// and a twist (0 = lying flat, face up). From the twist we get the surface normal,
// and from the normal the shading, so one routine draws a flat band, a puffed
// bow loop, a twisting tail or a loose ribbon falling off the parcel.
import { LIGHT } from "./light.ts";

export type RibbonKind = "satin" | "velvet" | "check" | "twine" | "jute";
export type RGB = [number, number, number];
export type RibbonDef = { id: string; name: string; kind: RibbonKind; rgb: RGB; alt?: RGB; width: number };
export type Tie = "cross" | "band" | "none";

export const RIBBONS: RibbonDef[] = [
  { id: "cranberry", name: "Cranberry satin", kind: "satin", rgb: [176, 26, 42], width: 20 },
  { id: "pine", name: "Pine satin", kind: "satin", rgb: [26, 82, 54], width: 20 },
  { id: "gold", name: "Gold satin", kind: "satin", rgb: [206, 160, 70], width: 20 },
  { id: "ivory", name: "Ivory satin", kind: "satin", rgb: [242, 233, 214], width: 20 },
  { id: "midnight", name: "Midnight satin", kind: "satin", rgb: [32, 44, 90], width: 20 },
  { id: "blush", name: "Blush satin", kind: "satin", rgb: [238, 172, 182], width: 20 },
  { id: "velvet", name: "Red velvet", kind: "velvet", rgb: [132, 14, 30], width: 22 },
  { id: "check", name: "Gingham ribbon", kind: "check", rgb: [200, 40, 52], alt: [251, 247, 240], width: 20 },
  { id: "baker", name: "Baker's twine", kind: "twine", rgb: [212, 36, 54], alt: [250, 245, 238], width: 3.4 },
  { id: "jute", name: "Jute twine", kind: "jute", rgb: [196, 158, 104], alt: [146, 112, 68], width: 4.6 },
];
export const ribbonById = (id: string) => RIBBONS.find((r) => r.id === id) ?? RIBBONS[0];
export const isString = (r: RibbonDef) => r.kind === "twine" || r.kind === "jute";

export type SP = { x: number; y: number; w: number; tw: number };

const clamp = (v: number, a = 0, b = 255) => Math.max(a, Math.min(b, v));
const rgb = (c: number[], k = 1, add = 0) =>
  `rgb(${clamp(c[0] * k + add) | 0},${clamp(c[1] * k + add) | 0},${clamp(c[2] * k + add) | 0})`;

// Catmull-Rom through control points [x, y, twist], sampled evenly per span.
export function spline(ctrl: [number, number, number][], perSpan: number, width: number | ((t: number) => number)): SP[] {
  const pts: SP[] = [];
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const spans = ctrl.length - 1;
  for (let i = 0; i < spans; i++) {
    const [p0, p1, p2, p3] = [P[i], P[i + 1], P[i + 2], P[i + 3]];
    for (let s = 0; s < perSpan; s++) {
      if (i > 0 && s === 0) continue;
      const t = s / (perSpan - 1);
      const t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const g = (i + t) / spans;
      pts.push({
        x: f(p0[0], p1[0], p2[0], p3[0]),
        y: f(p0[1], p1[1], p2[1], p3[1]),
        tw: f(p0[2], p1[2], p2[2], p3[2]),
        w: typeof width === "function" ? width(g) : width,
      });
    }
  }
  return pts;
}

type Quad = { a: [number, number][]; n: [number, number, number]; back: boolean; s: number };

// Geometry of a strip as quads, with a surface normal per quad.
function quads(pts: SP[], notchEnd: boolean): Quad[] {
  const out: Quad[] = [];
  const n = pts.length;
  if (n < 2) return out;
  const edge: { ax: number; ay: number; bx: number; by: number; tx: number; ty: number; nx: number; ny: number; c: number; s: number; len: number }[] = [];
  let len = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const nx = -ty, ny = tx;
    const c = Math.cos(p.tw), s = Math.sin(p.tw);
    const hw = (p.w / 2) * (Math.abs(c) < 0.06 ? Math.sign(c || 1) * 0.06 : c);
    if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    edge.push({ ax: p.x + nx * hw, ay: p.y + ny * hw, bx: p.x - nx * hw, by: p.y - ny * hw, tx, ty, nx, ny, c, s, len });
  }
  for (let i = 0; i < n - 1; i++) {
    const e0 = edge[i], e1 = edge[i + 1];
    const c = (e0.c + e1.c) / 2, s = (e0.s + e1.s) / 2;
    const nx = (e0.nx + e1.nx) / 2, ny = (e0.ny + e1.ny) / 2;
    // normal = -sin(tw) * inPlaneNormal + cos(tw) * up
    let N: [number, number, number] = [-nx * s, -ny * s, c];
    const back = c < 0;
    if (back) N = [-N[0], -N[1], -N[2]];
    // overlap each quad slightly along the strip to hide seams
    const ox = e0.tx * 0.35, oy = e0.ty * 0.35;
    const poly: [number, number][] = [
      [e0.ax - ox, e0.ay - oy],
      [e1.ax + ox, e1.ay + oy],
      [e1.bx + ox, e1.by + oy],
      [e0.bx - ox, e0.by - oy],
    ];
    if (notchEnd && i === n - 2) {
      const p = pts[n - 1];
      const depth = Math.abs((p.w / 2) * e1.c) * 1.1;
      poly.splice(2, 0, [p.x - e1.tx * depth, p.y - e1.ty * depth]);
    }
    out.push({ a: poly, n: N, back, s: e0.len });
  }
  return out;
}

const [LX, LY, LZ] = LIGHT;
const HN = Math.hypot(LX, LY, LZ + 1);
const [HX, HY, HZ] = [LX / HN, LY / HN, (LZ + 1) / HN];

function quadColor(def: RibbonDef, q: Quad, u: number, lane = 0): string {
  const [nx, ny, nz] = q.n;
  const diff = Math.max(0, nx * LX + ny * LY + nz * LZ);
  const nh = Math.max(0, nx * HX + ny * HY + nz * HZ);
  switch (def.kind) {
    case "satin": {
      const spec = Math.max(0, Math.pow(nh, 34) - 0.06) * 0.7 + Math.pow(nh, 120) * 0.25;
      const k = (q.back ? 0.86 : 1) * (0.5 + 0.62 * diff);
      return rgb(def.rgb, k, spec * 255);
    }
    case "velvet": {
      const rim = Math.pow(1 - nz, 2) * 70;
      return rgb(def.rgb, 0.4 + 0.62 * diff, rim);
    }
    case "check": {
      const size = 7 * u;
      const row = Math.floor(q.s / size) % 2 === 0;
      const level = (row ? 1 : 0) + (lane === 1 ? 1 : 0);
      const base = q.back ? def.alt! : level === 0 ? def.alt! : level === 1 ? mix(def.alt!, def.rgb, 0.55) : def.rgb;
      const spec = Math.pow(nh, 18) * 0.4;
      return rgb(base, 0.5 + 0.62 * diff, spec * 255);
    }
    case "twine": {
      const stripe = Math.floor(q.s / (2.3 * u)) % 2 === 0;
      return rgb(stripe ? def.rgb : def.alt!, 0.55 + 0.5 * diff);
    }
    case "jute": {
      const v = Math.sin(q.s / (1.7 * u)) * 0.08;
      return rgb(mix(def.rgb, def.alt!, 0.3 + v * 2), 0.6 + 0.45 * diff);
    }
  }
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function lanePolys(q: Quad, lanes: number): [number, number][][] {
  if (lanes === 1 || q.a.length !== 4) return [q.a];
  const [a0, a1, b1, b0] = q.a;
  const lerp = (p: [number, number], r: [number, number], t: number): [number, number] => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
  const out: [number, number][][] = [];
  for (let i = 0; i < lanes; i++) {
    const t0 = i / lanes, t1 = (i + 1) / lanes;
    out.push([lerp(a0, b0, t0), lerp(a1, b1, t0), lerp(a1, b1, t1), lerp(a0, b0, t1)]);
  }
  return out;
}

function trace(ctx: CanvasRenderingContext2D | Path2D, poly: [number, number][]) {
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
}

export function stripPath(pts: SP[], notchEnd = false): Path2D {
  const p = new Path2D();
  for (const q of quads(pts, notchEnd)) trace(p, q.a);
  return p;
}

export function drawStrip(ctx: CanvasRenderingContext2D, pts: SP[], def: RibbonDef, u: number, notchEnd = false) {
  const qs = quads(pts, notchEnd);
  const lanes = def.kind === "check" ? 3 : 1;
  for (const q of qs) {
    const polys = lanePolys(q, lanes);
    polys.forEach((poly, lane) => {
      ctx.fillStyle = quadColor(def, q, u, lane);
      ctx.beginPath();
      trace(ctx, poly);
      ctx.fill();
    });
  }
  // edges: a fine darker line on both sides gives the ribbon its thickness
  if (!isString(def)) {
    ctx.lineWidth = Math.max(0.6, 0.55 * u);
    ctx.strokeStyle = "rgba(0,0,0,0.16)";
    for (const side of [0, 1]) {
      ctx.beginPath();
      qs.forEach((q, i) => {
        const p = side ? q.a[q.a.length - 1] : q.a[0];
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      });
      ctx.stroke();
    }
  } else if (def.kind === "jute") {
    // loose fibres
    ctx.strokeStyle = "rgba(120,90,50,0.35)";
    ctx.lineWidth = 0.35 * u;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 3) {
      const p = pts[i];
      const a = (i * 2.399) % (Math.PI * 2);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * 2.6 * u, p.y + Math.sin(a) * 2.6 * u);
    }
    ctx.stroke();
  }
}

// Draw only the shadow of a path, offset and blurred, without the path itself.
// The path is drawn far off-canvas and only its shadow is offset back into view.
// Shadow offsets are in device pixels, so the shift is mapped through the
// inverse of the current transform (the tag, for one, is drawn rotated).
export function dropShadow(ctx: CanvasRenderingContext2D, path: Path2D, dx: number, dy: number, blur: number, color: string) {
  const K = 10000;
  const m = ctx.getTransform();
  const det = m.a * m.d - m.b * m.c || 1;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = dx + K;
  ctx.shadowOffsetY = dy;
  ctx.translate((-m.d * K) / det, (m.b * K) / det);
  ctx.fillStyle = "#000";
  ctx.fill(path);
  ctx.restore();
}

// A flat band of wide ribbon, drawn as one piece so it has no seams: shaded
// across its width (edges roll away from the light) and with a soft sheen
// along its length.
export function drawBand(ctx: CanvasRenderingContext2D, pts: SP[], def: RibbonDef, u: number) {
  if (isString(def) || pts.length < 2) return drawStrip(ctx, pts, def, u);
  const a = pts[0], b = pts[pts.length - 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const w = a.w;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  const base = def.kind === "velvet" ? 0.9 : 1;
  if (def.kind === "check") {
    ctx.fillStyle = rgb(def.alt!);
    ctx.fillRect(0, -w / 2, len, w);
    const size = 7 * u;
    ctx.fillStyle = rgb(def.rgb, 1, 0);
    ctx.globalAlpha = 0.55;
    for (let x = 0; x < len; x += size * 2) ctx.fillRect(x, -w / 2, size, w);
    ctx.fillRect(0, -w / 6, len, w / 3);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = rgb(def.rgb, base);
    ctx.fillRect(0, -w / 2, len, w);
  }
  // across the width
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, "rgba(0,0,0,0.22)");
  g.addColorStop(0.18, "rgba(255,255,255,0.10)");
  g.addColorStop(0.42, "rgba(255,255,255,0.16)");
  g.addColorStop(0.7, "rgba(0,0,0,0.02)");
  g.addColorStop(1, "rgba(0,0,0,0.26)");
  ctx.fillStyle = g;
  ctx.fillRect(0, -w / 2, len, w);
  // along the length: satin catches the light in long soft patches
  if (def.kind !== "velvet") {
    const s = ctx.createLinearGradient(0, 0, len, 0);
    const k = Math.round(len / (60 * u));
    for (let i = 0; i <= k; i++) {
      const v = Math.sin(i * 2.17 + a.x * 0.01) * 0.5 + 0.5;
      s.addColorStop(i / Math.max(1, k), `rgba(255,255,255,${0.03 + v * 0.1})`);
    }
    ctx.fillStyle = s;
    ctx.fillRect(0, -w / 2, len, w);
  }
  ctx.restore();
}

// A flat band across the parcel, from (x0,y0) to (x1,y1).
export function bandStrip(x0: number, y0: number, x1: number, y1: number, w: number, segs = 8): SP[] {
  const pts: SP[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, w, tw: 0.04 * Math.sin(t * Math.PI * 3) });
  }
  return pts;
}

// ---------------------------------------------------------------- bow
export type BowParts = { tails: SP[][]; loops: SP[][]; knot: SP[]; holes: Path2D[] };

// A bow at (cx, cy). `g` is the size of the bow in px per bow unit; `w` the ribbon
// width in px. `slack` 0..1 loosens it (1 = the loops have pulled through).
export function bow(cx: number, cy: number, g: number, w: number, slack = 0, string = false): BowParts {
  const S = (pts: [number, number, number][]) => pts.map(([x, y, t]) => [cx + x * g, cy + y * g, t] as [number, number, number]);
  const loopK = 1 - slack;
  const L = (x: number, y: number) => [x * loopK, y * loopK] as const;
  const per = string ? 10 : 14;
  const loops: SP[][] = [];
  const holes: Path2D[] = [];
  if (loopK > 0.04) {
    // a puffed loop: out along the top, round the far end, back along the bottom
    const left: [number, number, number][] = string
      ? [
          [...L(-0.2, -0.1), 0],
          [...L(-1.2, -1.1), 0],
          [...L(-2.4, -1.25), 0],
          [...L(-2.9, -0.5), 0],
          [...L(-2.2, 0.15), 0],
          [...L(-1.0, 0.25), 0],
          [...L(-0.2, 0.08), 0],
        ]
      : [
          [...L(-0.32, -0.16), 1.1],
          [...L(-1.2, -0.88), 0.55],
          [...L(-2.45, -1.1), 0.28],
          [...L(-3.3, -0.78), 0.55],
          [...L(-3.5, -0.08), 1.25],
          [...L(-3.0, 0.42), 2.35],
          [...L(-2.0, 0.5), 2.55],
          [...L(-1.0, 0.36), 2.35],
          [...L(-0.3, 0.12), 1.7],
        ];
    const right: [number, number, number][] = left.map(([x, y, t]) => [-x * 0.95, y * 0.97 + 0.03, -t]);
    const wf = (t: number) => w * (string ? 1 : 0.9 + 0.1 * Math.sin(Math.PI * t));
    for (const side of [left, right]) {
      const pts = spline(S(side), per, wf);
      loops.push(pts);
      const h = new Path2D();
      pts.forEach((p, i) => (i ? h.lineTo(p.x, p.y) : h.moveTo(p.x, p.y)));
      h.closePath();
      holes.push(h);
    }
  }
  const tl = 1 + slack * 0.9; // tails lengthen as the loops pull through
  const tails = [
    spline(
      S([
        [-0.15, 0.25, 0.15],
        [-0.55, 1.15 * tl, 0.45],
        [-1.15, 2.3 * tl, 0.95],
        [-1.55, 3.4 * tl, 0.55],
        [-2.2, 4.4 * tl, 0.25],
      ]),
      per,
      w,
    ),
    spline(
      S([
        [0.15, 0.25, -0.35],
        [0.7, 1.25 * tl, -0.1],
        [1.45, 2.4 * tl, 0.55],
        [2.15, 3.25 * tl, 0.3],
        [2.85, 3.95 * tl, 0.05],
      ]),
      per,
      w,
    ),
  ];
  const kw = string ? w * 1.6 : w * 1.18;
  const knot = spline(
    S([
      [0.02, -0.5 * (string ? 0.5 : 1), 0.25],
      [0, 0, 0.0],
      [-0.02, 0.5 * (string ? 0.5 : 1), -0.25],
    ]),
    6,
    kw,
  );
  return { tails, loops, knot, holes };
}

export function bowPath(b: BowParts): Path2D {
  const p = new Path2D();
  for (const s of [...b.tails, ...b.loops, b.knot]) p.addPath(stripPath(s));
  for (const h of b.holes) p.addPath(h);
  return p;
}

export function drawBow(ctx: CanvasRenderingContext2D, b: BowParts, def: RibbonDef, u: number) {
  for (const t of b.tails) drawStrip(ctx, t, def, u, !isString(def));
  if (!isString(def)) {
    // the inside of each loop, in its own shade
    for (const h of b.holes) {
      ctx.fillStyle = rgb(def.kind === "check" ? def.rgb : def.rgb, 0.42);
      ctx.fill(h);
    }
  }
  for (const l of b.loops) drawStrip(ctx, l, def, u);
  drawStrip(ctx, b.knot, def, u);
  if (!isString(def) && b.knot.length > 2) {
    // gathers in the knot
    const k = b.knot[Math.floor(b.knot.length / 2)];
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 0.7 * u;
    ctx.beginPath();
    for (const dx of [-0.22, 0.2]) {
      ctx.moveTo(k.x + dx * k.w, k.y - k.w * 0.42);
      ctx.quadraticCurveTo(k.x + dx * k.w * 1.4, k.y, k.x + dx * k.w, k.y + k.w * 0.42);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- tag
export type TagGeom = { x: number; y: number; w: number; h: number; rot: number; hole: { x: number; y: number } };

// A tag hanging from the knot by a short string, swinging by `swing` radians.
export function tagGeometry(kx: number, ky: number, u: number, swing = 0): TagGeom {
  const w = 104 * u, h = 50 * u;
  const rot = -0.36 + swing;
  const hx = kx + 46 * u + swing * 30 * u, hy = ky + 64 * u;
  return { x: hx, y: hy, w, h, rot, hole: { x: hx, y: hy } };
}

export function tagPath(t: TagGeom): Path2D {
  const p = new Path2D();
  const { w, h } = t;
  const c = h * 0.32;
  // the tag is drawn in its own frame: hole end at the origin, body to the right
  p.moveTo(-h * 0.18, -h / 2 + c);
  p.lineTo(-h * 0.18 + c, -h / 2);
  p.lineTo(w, -h / 2);
  p.lineTo(w, h / 2);
  p.lineTo(-h * 0.18 + c, h / 2);
  p.lineTo(-h * 0.18, h / 2 - c);
  p.closePath();
  return p;
}

export function drawTag(ctx: CanvasRenderingContext2D, t: TagGeom, u: number, text: string, from: string, kx: number, ky: number, stringDef: RibbonDef) {
  // string from the knot to the hole
  const sx = t.hole.x + Math.cos(t.rot) * 2 * u, sy = t.hole.y + Math.sin(t.rot) * 2 * u;
  const midx = (kx + sx) / 2 + 6 * u, midy = (ky + sy) / 2 + 10 * u;
  const str: SP[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = i / 16;
    const x = (1 - a) * (1 - a) * kx + 2 * (1 - a) * a * midx + a * a * sx;
    const y = (1 - a) * (1 - a) * ky + 2 * (1 - a) * a * midy + a * a * sy;
    str.push({ x, y, w: 1.6 * u, tw: 0 });
  }
  const twine: RibbonDef = stringDef.kind === "jute" ? stringDef : { ...RIBBONS.find((r) => r.id === "baker")!, rgb: [168, 132, 92], alt: [214, 186, 148] };

  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.rot);
  const path = tagPath(t);
  dropShadow(ctx, path, 3 * u, 6 * u, 7 * u, "rgba(40,25,10,0.28)");
  const g = ctx.createLinearGradient(0, -t.h / 2, t.w * 0.4, t.h / 2);
  g.addColorStop(0, "#fbf3e2");
  g.addColorStop(1, "#efe1c4");
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.strokeStyle = "rgba(120,90,50,0.25)";
  ctx.lineWidth = 0.6 * u;
  ctx.stroke(path);
  // eyelet
  ctx.beginPath();
  ctx.arc(4 * u, 0, 5.4 * u, 0, Math.PI * 2);
  ctx.fillStyle = "#c9a45a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4 * u, 0, 3.1 * u, 0, Math.PI * 2);
  ctx.fillStyle = "#6b5233";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,240,200,0.7)";
  ctx.lineWidth = 0.8 * u;
  ctx.beginPath();
  ctx.arc(4 * u, 0, 4.4 * u, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  // handwriting
  ctx.fillStyle = "#2b2622";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cx = (t.w + 12 * u) / 2;
  const lines = from ? [text, `love, ${from}`] : [text];
  let size = lines.length > 1 ? 17 * u : 23 * u;
  ctx.font = `${size}px Caveat, "Comic Sans MS", cursive`;
  while (Math.max(...lines.map((l) => ctx.measureText(l).width)) > t.w - 24 * u && size > 9 * u) {
    size -= u;
    ctx.font = `${size}px Caveat, "Comic Sans MS", cursive`;
  }
  if (lines.length > 1) {
    ctx.fillText(lines[0], cx, -size * 0.52);
    ctx.fillText(lines[1], cx, size * 0.6);
  } else ctx.fillText(lines[0], cx, size * 0.05);
  ctx.restore();

  ctx.save();
  dropShadow(ctx, stripPath(str), 1.5 * u, 2.5 * u, 2 * u, "rgba(0,0,0,0.25)");
  drawStrip(ctx, str, twine, u);
  ctx.restore();
}
