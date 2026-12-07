// The parcel: a book, record or film, wrapped, on a canvas.
//
// Everything is laid out in parcel units (a book is about 440 units tall) and
// drawn in device pixels (u = device pixels per unit). Senders decorate it
// ("edit"); recipients untie the ribbon and tear the paper off ("open").
import { PAPERS, paperById, type PaperId } from "./papers.ts";
import { paperLight } from "./light.ts";
import { RIBBONS, ribbonById, isString, bandStrip, bow, bowPath, drawBow, drawBand, dropShadow, stripPath, tagGeometry, drawTag, type Tie, type SP } from "./ribbons.ts";
import { stickerById, stickerCanvas, type PlacedSticker, type StickerId } from "./stickers.ts";
import { drawUnder, drawVinyl } from "./under.ts";
import { seeded, makeCanvas, valueNoise, type Rand } from "./rand.ts";

export type Medium = "books" | "music" | "films";
export type Design = {
  paper: PaperId;
  ribbon: string;
  tie: Tie;
  stickers: PlacedSticker[];
  to: string;
  from: string;
  seed: number;
};
export type Phase = "wrapped" | "untying" | "sliding" | "tearing" | "clearing" | "open";
export type Sound = "tear" | "swish" | "pop" | "rustle" | "untie";

export const DEFAULT_DESIGN: Design = { paper: "apollo", ribbon: "cranberry", tie: "cross", stickers: [], to: "", from: "", seed: 1 };

type Pt = [number, number];
type Piece = {
  canvas: HTMLCanvasElement; // front, in device px
  back: HTMLCanvasElement;
  x: number; // centre, units
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number; // 0..1, 0.5 = edge on
  vf: number;
  scale: number;
  life: number;
  showBack: boolean;
};
type Tear = { poly: Pt[]; seed: number };

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeIn = (t: number) => Math.pow(Math.min(1, Math.max(0, t)), 2.2);

export type ParcelOptions = {
  medium: Medium;
  aspect: number;
  cover: string | null;
  title: string;
  creator: string;
  design: Design;
  mode: "edit" | "open" | "static";
  onPhase?: (p: Phase) => void;
  onDesign?: (d: Design) => void;
  onSound?: (s: Sound, strength?: number) => void;
  onHint?: (h: string) => void;
};

export class Parcel {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private o: ParcelOptions;
  private design: Design;
  private img: HTMLImageElement | null = null;

  // layout
  private dpr = 1;
  private cw = 0;
  private ch = 0;
  private u = 1; // device px per unit
  private Wu = 300; // parcel size in units
  private Hu = 440;
  private ox = 0; // parcel origin, device px
  private oy = 0;

  // caches (device px, parcel-sized)
  private pattern: HTMLCanvasElement | null = null;
  private patternKey = "";
  private paper: HTMLCanvasElement | null = null;
  private under: HTMLCanvasElement | null = null;
  private scratch: HTMLCanvasElement | null = null;

  // opening
  phase: Phase = "wrapped";
  private slack = 0;
  private tug: Pt = [0, 0];
  private slide = { t: 0, dx: 0.6, dy: 0.8 };
  private tears: Tear[] = [];
  private grid: Uint8Array = new Uint8Array(0);
  private gw = 40;
  private gh = 60;
  private pieces: Piece[] = [];
  private active: { s: Pt; p: Pt; seed: number } | null = null;
  private clearT = 0;
  private openT = 0;
  private vinyl = 0;

  // editing
  private drag: { i: number; dx: number; dy: number; moved: number; start: Pt } | null = null;
  private pull: { start: Pt } | null = null;
  private raf = 0;
  private last = 0;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, o: ParcelOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.o = o;
    this.design = { ...o.design, stickers: o.design.stickers.map((s) => ({ ...s })) };
    if (o.design.tie === "none" && o.mode === "open") this.phase = "tearing";
    this.setAspect(o.aspect);
    if (o.cover) this.loadCover(o.cover);
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("pointerleave", this.hover);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.canvas.removeEventListener("pointerleave", this.hover);
  }

  private loadCover(src: string) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (this.destroyed) return;
      this.img = img;
      this.under = null;
      this.draw();
    };
    img.src = src;
  }

  private setAspect(aspect: number) {
    const a = Math.max(0.5, Math.min(1.6, aspect || 0.66));
    if (this.o.medium === "music") {
      this.Wu = this.Hu = 400;
    } else if (this.o.medium === "films") {
      this.Hu = 430;
      this.Wu = 430 * 0.7;
    } else if (a <= 1) {
      this.Hu = 440;
      this.Wu = 440 * a;
    } else {
      this.Wu = 470;
      this.Hu = 470 / a;
    }
    this.gw = 40;
    this.gh = Math.max(8, Math.round((40 * this.Hu) / this.Wu));
    this.grid = new Uint8Array(this.gw * this.gh).fill(1);
  }

  // ------------------------------------------------------------ layout
  resize(cssW: number, cssH: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cw = Math.round(cssW * this.dpr);
    this.ch = Math.round(cssH * this.dpr);
    this.canvas.width = this.cw;
    this.canvas.height = this.ch;
    const needW = this.Wu + 96, needH = this.Hu + 104;
    this.u = Math.min(this.cw / needW, this.ch / needH);
    this.ox = (this.cw - this.Wu * this.u) / 2;
    this.oy = (this.ch - this.Hu * this.u) / 2 - 6 * this.u;
    this.pattern = null;
    this.paper = null;
    this.under = null;
    this.draw();
  }

  setDesign(d: Design) {
    const sameTie = d.tie === this.design.tie;
    this.design = { ...d, stickers: d.stickers.map((s) => ({ ...s })) };
    this.paper = null;
    if (!sameTie && this.o.mode === "open") this.phase = d.tie === "none" ? "tearing" : "wrapped";
    this.draw();
  }

  get W() {
    return this.Wu * this.u;
  }
  get H() {
    return this.Hu * this.u;
  }
  private knot(): Pt {
    const y = this.o.medium === "music" ? 0.46 : 0.43;
    return [this.Wu * 0.5, this.Hu * y];
  }

  // ------------------------------------------------------------ textures
  private buildPattern() {
    const def = paperById(this.design.paper);
    const key = `${def.id}|${this.W | 0}x${this.H | 0}|${this.design.seed}`;
    if (this.pattern && this.patternKey === key) return this.pattern;
    const c = makeCanvas(this.W, this.H);
    const ctx = c.getContext("2d")!;
    def.draw(ctx, c.width, c.height, this.u, seeded(this.design.seed * 7919 + 13));
    this.pattern = c;
    this.patternKey = key;
    return c;
  }

  private buildPaper() {
    if (this.paper) return this.paper;
    const def = paperById(this.design.paper);
    const pat = this.buildPattern();
    const c = makeCanvas(pat.width, pat.height);
    const ctx = c.getContext("2d")!;
    const u = this.u;
    ctx.beginPath();
    ctx.roundRect(0, 0, c.width, c.height, 4 * u);
    ctx.clip();
    ctx.drawImage(pat, 0, 0);
    // stickers sit on the paper, so they take its creases and tear with it
    this.design.stickers.forEach((s, i) => {
      if (this.drag?.i === i) return;
      this.drawSticker(ctx, s, 0, 0, false);
    });
    const light = paperLight({
      w: c.width,
      h: c.height,
      u,
      bevel: this.o.medium === "music" ? 5 : this.o.medium === "films" ? 7 : 8,
      radius: 4,
      seed: this.design.seed,
      finish: def.finish,
    });
    ctx.imageSmoothingQuality = "high";
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(light.shade, 0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(light.glow, 0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "source-over";
    for (const t of this.tears) this.applyTear(ctx, t);
    this.paper = c;
    return c;
  }

  private buildUnder() {
    if (this.under) return this.under;
    const c = makeCanvas(this.W, this.H);
    drawUnder(c.getContext("2d")!, this.o.medium, this.img, c.width, c.height, this.u, this.o.title, this.o.creator);
    this.under = c;
    return c;
  }

  private stickerPx(id: StickerId) {
    return stickerById(id).size * this.u;
  }

  private drawSticker(ctx: CanvasRenderingContext2D, s: PlacedSticker, ox: number, oy: number, lifted: boolean) {
    const art = stickerCanvas(s.id, this.stickerPx(s.id));
    const x = ox + s.x * this.W, y = oy + s.y * this.H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((s.r * Math.PI) / 180);
    if (lifted) ctx.scale(1.08, 1.08);
    ctx.shadowColor = lifted ? "rgba(40,20,5,0.35)" : "rgba(40,20,5,0.28)";
    ctx.shadowBlur = (lifted ? 14 : 3) * this.u;
    ctx.shadowOffsetX = (lifted ? 6 : 0.8) * this.u;
    ctx.shadowOffsetY = (lifted ? 12 : 1.5) * this.u;
    ctx.drawImage(art, -art.width / 2, -art.height / 2);
    ctx.restore();
  }

  // ------------------------------------------------------------ drawing
  draw() {
    if (this.destroyed || !this.cw) return;
    const ctx = this.ctx;
    const u = this.u;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.cw, this.ch);

    const open = this.phase === "open";
    const showUnder = this.tears.length > 0 || this.active || this.phase === "clearing" || open;
    const paperLeft = !open;
    const shift = this.o.medium === "music" && open ? -this.vinyl * this.W * 0.21 : 0;
    ctx.translate(this.ox + shift, this.oy);

    // contact shadow on the table
    const body = new Path2D();
    body.roundRect(0, 0, this.W, this.H, 4 * u);
    dropShadow(ctx, body, 0, 16 * u, 34 * u, "rgba(60,38,18,0.26)");
    dropShadow(ctx, body, 0, 2 * u, 5 * u, "rgba(40,25,10,0.32)");

    if (this.o.medium === "music" && open && this.vinyl > 0) {
      const R = this.W * 0.47;
      drawVinyl(ctx, this.W / 2 + this.vinyl * this.W * 0.42, this.H / 2, R, this.img, this.vinyl * 1.2);
    }
    if (showUnder) ctx.drawImage(this.buildUnder(), 0, 0);

    if (paperLeft && this.phase !== "clearing") {
      const paper = this.buildPaper();
      ctx.save();
      if (this.active) {
        const clip = new Path2D();
        clip.rect(-10 * u, -10 * u, this.W + 20 * u, this.H + 20 * u);
        clip.addPath(this.polyPath(this.activePoly()));
        ctx.clip(clip, "evenodd");
      }
      if (showUnder) {
        // the paper's torn edges cast a small shadow on what's inside
        ctx.shadowColor = "rgba(30,15,5,0.35)";
        ctx.shadowBlur = 4 * u;
        ctx.shadowOffsetX = 1 * u;
        ctx.shadowOffsetY = 2 * u;
      }
      ctx.drawImage(paper, 0, 0);
      ctx.restore();
      if (this.active) {
        this.drawActiveRim(ctx);
        this.drawFlap(ctx);
      }
    }

    if (this.design.tie !== "none" && (this.phase === "wrapped" || this.phase === "untying" || this.phase === "sliding")) this.drawRibbon(ctx);

    // a sticker being dragged floats above everything
    if (this.drag) this.drawSticker(ctx, this.design.stickers[this.drag.i], 0, 0, true);

    for (const p of this.pieces) this.drawPiece(ctx, p);
  }

  private drawRibbon(ctx: CanvasRenderingContext2D) {
    const u = this.u;
    const def = ribbonById(this.design.ribbon);
    const str = isString(def);
    const w = def.width * u;
    const [kxU, kyU] = this.knot();
    let kx = kxU * u, ky = kyU * u;

    ctx.save();
    let alpha = 1;
    if (this.phase === "sliding") {
      const t = easeIn(this.slide.t);
      const dist = Math.hypot(this.W, this.H) * 1.15;
      ctx.translate(this.slide.dx * dist * t, this.slide.dy * dist * t);
      ctx.rotate(0.25 * t * Math.sign(this.slide.dx || 1));
      alpha = 1 - Math.max(0, (this.slide.t - 0.7) / 0.3);
    }
    ctx.globalAlpha = alpha;
    kx += this.tug[0] * u;
    ky += this.tug[1] * u;

    // bands
    const bands: SP[][] = [];
    const over = 3 * u;
    const loose = this.phase === "sliding" ? 1 : this.slack;
    const sag = (pts: SP[]) => pts.map((p, i) => ({ ...p, x: p.x + Math.sin((i / (pts.length - 1)) * Math.PI) * loose * 6 * u }));
    const pair = (fn: (off: number) => SP[]) => (str ? [fn(-2.2 * u), fn(2.2 * u)] : [fn(0)]);
    if (this.design.tie === "cross") {
      bands.push(...pair((o) => sag(bandStrip(kx + o, -over, kx + o, this.H + over, w))));
      bands.push(...pair((o) => bandStrip(-over, ky + o, this.W + over, ky + o, w)));
    } else {
      bands.push(...pair((o) => bandStrip(-over, ky + o, this.W + over, ky + o, w)));
    }
    const bandShadow = new Path2D();
    bands.forEach((b) => bandShadow.addPath(stripPath(b)));
    dropShadow(ctx, bandShadow, 1.2 * u, 2.2 * u, 3 * u, str ? "rgba(30,15,5,0.4)" : "rgba(30,15,5,0.3)");
    bands.forEach((b) => drawBand(ctx, b, def, u));

    // bow
    const g = (str ? 15 : def.width * 0.98) * u;
    const b = bow(kx, ky, g, w, this.phase === "sliding" ? 1 : this.slack, str);
    dropShadow(ctx, bowPath(b), 3 * u, 6 * u, 7 * u, "rgba(30,15,5,0.32)");
    drawBow(ctx, b, def, u);

    // tag (it hangs from the ribbon, so no ribbon, no tag)
    const t = tagGeometry(kx, ky + (str ? 4 : 10) * u, u, this.slack * 0.25);
    const label = this.design.to ? `for ${this.design.to}` : "for you";
    drawTag(ctx, t, u, label, this.design.from, kx + (str ? 2 : 4) * u, ky + (str ? 3 : 8) * u, def);
    ctx.restore();
  }

  // ------------------------------------------------------------ tearing
  private polyPath(poly: Pt[]) {
    const p = new Path2D();
    poly.forEach(([x, y], i) => (i ? p.lineTo(x * this.u, y * this.u) : p.moveTo(x * this.u, y * this.u)));
    p.closePath();
    return p;
  }

  // A torn strip from s to f, `hw` units either side, with ragged edges.
  private tearPoly(s: Pt, f: Pt, seed: number, hw = 50): Pt[] {
    const r = seeded(seed);
    const n1 = valueNoise(seed), n2 = valueNoise(seed + 9);
    const dx = f[0] - s[0], dy = f[1] - s[1];
    const L = Math.max(1, Math.hypot(dx, dy));
    const tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
    const width = (t: number, side: number) => hw * (1 + 0.22 * (side ? n1(t / 60, 0.5) : n2(t / 55, 3.1))) * (0.92 + 0.08 * Math.min(1, t / 40));
    const jag = () => (r() - 0.5) * 3.2 + (r() < 0.12 ? (r() - 0.5) * 6 : 0);
    const left: Pt[] = [], right: Pt[] = [];
    for (let t = 0; t <= L; t += 3.2) {
      const wl = width(t, 1) + jag(), wr = width(t, 0) + jag();
      left.push([s[0] + tx * t + nx * wl, s[1] + ty * t + ny * wl]);
      right.push([s[0] + tx * t - nx * wr, s[1] + ty * t - ny * wr]);
    }
    const cap = (c: Pt, from: number, sweep: number, rad: number) => {
      const out: Pt[] = [];
      const steps = 12;
      for (let k = 1; k < steps; k++) {
        const a = from + (sweep * k) / steps;
        const rr = rad * (0.75 + 0.25 * Math.sin(k * 1.7 + seed)) + jag();
        out.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]);
      }
      return out;
    };
    const base = Math.atan2(ny, nx);
    const endCap = cap(f, base, -Math.PI, hw * 0.9);
    const startCap = cap(s, base + Math.PI, -Math.PI, hw * 0.9);
    return [...left, ...endCap, ...right.reverse(), ...startCap];
  }

  private activePoly(): Pt[] {
    const a = this.active!;
    const f: Pt = [(a.s[0] + a.p[0]) / 2, (a.s[1] + a.p[1]) / 2];
    return this.tearPoly(a.s, f, a.seed);
  }

  // Reflection across the fold: the line through f, perpendicular to the pull.
  private foldMatrix(s: Pt, p: Pt): DOMMatrix {
    const dx = p[0] - s[0], dy = p[1] - s[1];
    const L = Math.hypot(dx, dy) || 1;
    const nx = dx / L, ny = dy / L;
    const fx = ((s[0] + p[0]) / 2) * this.u, fy = ((s[1] + p[1]) / 2) * this.u;
    const d = nx * fx + ny * fy;
    return new DOMMatrix([1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, 2 * d * nx, 2 * d * ny]);
  }

  // The torn-back strip, showing the plain side of the paper.
  private drawFlap(ctx: CanvasRenderingContext2D) {
    const a = this.active!;
    if (Math.hypot(a.p[0] - a.s[0], a.p[1] - a.s[1]) < 4) return;
    const def = paperById(this.design.paper);
    if (!this.scratch || this.scratch.width !== this.cw || this.scratch.height !== this.ch) this.scratch = makeCanvas(this.cw, this.ch);
    const c = this.scratch;
    const fc = c.getContext("2d")!;
    fc.setTransform(1, 0, 0, 1, 0, 0);
    fc.globalCompositeOperation = "source-over";
    fc.clearRect(0, 0, c.width, c.height);
    fc.save();
    fc.translate(this.ox, this.oy);
    fc.setTransform(fc.getTransform().multiply(this.foldMatrix(a.s, a.p)));
    fc.clip(this.polyPath(this.activePoly()));
    fc.drawImage(this.buildPaper(), 0, 0);
    fc.restore();
    fc.globalCompositeOperation = "source-atop";
    fc.fillStyle = def.back;
    fc.fillRect(0, 0, this.cw, this.ch);
    // curl shading: darker near the fold, lifting away from it
    const fx = this.ox + ((a.s[0] + a.p[0]) / 2) * this.u, fy = this.oy + ((a.s[1] + a.p[1]) / 2) * this.u;
    const px = this.ox + a.p[0] * this.u, py = this.oy + a.p[1] * this.u;
    const g = fc.createLinearGradient(fx, fy, px, py);
    g.addColorStop(0, "rgba(60,40,20,0.32)");
    g.addColorStop(0.12, "rgba(255,255,255,0.35)");
    g.addColorStop(0.5, "rgba(0,0,0,0.04)");
    g.addColorStop(1, "rgba(0,0,0,0.1)");
    fc.fillStyle = g;
    fc.fillRect(0, 0, this.cw, this.ch);
    fc.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowColor = "rgba(30,15,5,0.35)";
    ctx.shadowBlur = 10 * this.u;
    ctx.shadowOffsetX = 4 * this.u;
    ctx.shadowOffsetY = 8 * this.u;
    ctx.drawImage(c, 0, 0);
    ctx.restore();
  }

  // White torn fibres along the edge of the hole while it's being torn.
  private drawActiveRim(ctx: CanvasRenderingContext2D) {
    const def = paperById(this.design.paper);
    const path = this.polyPath(this.activePoly());
    ctx.save();
    const outside = new Path2D();
    outside.rect(-20 * this.u, -20 * this.u, this.W + 40 * this.u, this.H + 40 * this.u);
    outside.addPath(path);
    ctx.clip(outside, "evenodd");
    const clipPaper = new Path2D();
    clipPaper.roundRect(0, 0, this.W, this.H, 4 * this.u);
    ctx.clip(clipPaper);
    ctx.strokeStyle = def.edge;
    ctx.lineWidth = 4.2 * this.u;
    ctx.lineJoin = "round";
    ctx.stroke(path);
    ctx.restore();
  }

  private applyTear(ctx: CanvasRenderingContext2D, t: Tear) {
    const def = paperById(this.design.paper);
    const path = this.polyPath(t.poly);
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.strokeStyle = def.edge;
    ctx.lineJoin = "round";
    ctx.lineWidth = 4.6 * this.u;
    ctx.stroke(path);
    ctx.strokeStyle = "rgba(120,100,80,0.18)";
    ctx.lineWidth = 6 * this.u;
    ctx.setLineDash([1.2 * this.u, 2.6 * this.u]);
    ctx.stroke(path);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(path);
    ctx.restore();
  }

  private cover(poly: Pt[]) {
    // mark grid cells inside the polygon as torn
    const inside = (x: number, y: number) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    for (let gy = 0; gy < this.gh; gy++)
      for (let gx = 0; gx < this.gw; gx++) {
        const i = gy * this.gw + gx;
        if (!this.grid[i]) continue;
        if (inside(((gx + 0.5) / this.gw) * this.Wu, ((gy + 0.5) / this.gh) * this.Hu)) this.grid[i] = 0;
      }
  }

  revealed() {
    let left = 0;
    for (const v of this.grid) left += v;
    return 1 - left / this.grid.length;
  }

  private paperAt(x: number, y: number) {
    const gx = Math.floor((x / this.Wu) * this.gw), gy = Math.floor((y / this.Hu) * this.gh);
    if (gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh) return false;
    return this.grid[gy * this.gw + gx] === 1;
  }

  // A torn-off piece of paper as a sprite. With `m` (the fold), the piece starts
  // exactly where the folded-back flap was, plain side up.
  private makePiece(poly: Pt[], m: DOMMatrix | null, vx: number, vy: number, showBack: boolean): Piece | null {
    const u = this.u;
    const place = (pt: Pt): Pt => {
      if (!m) return pt;
      const px = pt[0] * u, py = pt[1] * u;
      return [(m.a * px + m.c * py + m.e) / u, (m.b * px + m.d * py + m.f) / u];
    };
    const P = poly.map(place);
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    let x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6, x1 = Math.max(...xs) + 6, y1 = Math.max(...ys) + 6;
    if (!m) {
      x0 = Math.max(x0, -6);
      y0 = Math.max(y0, -6);
      x1 = Math.min(x1, this.Wu + 6);
      y1 = Math.min(y1, this.Hu + 6);
    }
    const w = (x1 - x0) * u, h = (y1 - y0) * u;
    if (w < 2 || h < 2) return null;
    const def = paperById(this.design.paper);
    const front = makeCanvas(w, h);
    const fc = front.getContext("2d")!;
    fc.translate(-x0 * u, -y0 * u);
    if (m) fc.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    fc.clip(this.polyPath(poly));
    fc.drawImage(this.buildPaper(), 0, 0);
    fc.setTransform(1, 0, 0, 1, 0, 0);
    const back = makeCanvas(w, h);
    const bc = back.getContext("2d")!;
    bc.drawImage(front, 0, 0);
    bc.globalCompositeOperation = "source-in";
    bc.fillStyle = def.back;
    bc.fillRect(0, 0, w, h);
    const g = bc.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "rgba(255,255,255,0.25)");
    g.addColorStop(1, "rgba(0,0,0,0.12)");
    bc.globalCompositeOperation = "source-atop";
    bc.fillStyle = g;
    bc.fillRect(0, 0, w, h);
    return {
      canvas: front,
      back,
      x: (x0 + x1) / 2,
      y: (y0 + y1) / 2,
      vx,
      vy,
      rot: 0,
      vr: (Math.random() - 0.5) * 2.4,
      flip: 0,
      vf: 0.9 + Math.random() * 0.8,
      scale: 1,
      life: 1,
      showBack,
    };
  }

  private drawPiece(ctx: CanvasRenderingContext2D, p: Piece) {
    const u = this.u;
    const f = Math.cos(p.flip * Math.PI);
    const img = (f < 0) !== p.showBack ? p.back : p.canvas;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
    ctx.translate(p.x * u, p.y * u);
    ctx.rotate(p.rot);
    ctx.scale(p.scale, p.scale * Math.max(0.04, Math.abs(f)));
    ctx.shadowColor = "rgba(30,15,5,0.3)";
    ctx.shadowBlur = 14 * u;
    ctx.shadowOffsetX = 8 * u;
    ctx.shadowOffsetY = 16 * u;
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }

  private commitActive() {
    const a = this.active!;
    this.active = null;
    const L = Math.hypot(a.p[0] - a.s[0], a.p[1] - a.s[1]);
    if (L < 16) {
      this.draw();
      return;
    }
    // Letting go rips the strip away along most of the pull, not just up to the fold.
    const dx = (a.p[0] - a.s[0]) / L, dy = (a.p[1] - a.s[1]) / L;
    const f: Pt = [a.s[0] + (a.p[0] - a.s[0]) * 0.9, a.s[1] + (a.p[1] - a.s[1]) * 0.9];
    const poly = this.tearPoly(a.s, f, a.seed);
    const flap = this.tearPoly(a.s, [(a.s[0] + a.p[0]) / 2, (a.s[1] + a.p[1]) / 2], a.seed);
    const piece = this.makePiece(flap, this.foldMatrix(a.s, a.p), dx * 900, dy * 900 - 120, true);
    if (piece) this.pieces.push(piece);
    const rest = this.makePiece(poly, null, dx * 1100, dy * 1100 - 80, false);
    if (rest) {
      rest.life = 0.9;
      this.pieces.push(rest);
    }
    const tear = { poly, seed: a.seed };
    this.tears.push(tear);
    if (this.paper) this.applyTear(this.paper.getContext("2d")!, tear);
    this.cover(poly);
    this.o.onSound?.("tear", Math.min(1, L / 300));
    this.lastDir = [dx, dy];
    if (this.revealed() > 0.45 || this.tears.length >= 4) this.clearAll();
    else this.o.onHint?.("keep going, tear it all off");
    this.animate();
  }
  private lastDir: Pt = [0.6, 0.8];

  // Whatever paper is left comes away in two pieces.
  private clearAll() {
    if (this.phase === "clearing" || this.phase === "open") return;
    const [dx, dy] = this.lastDir;
    const nx = -dy, ny = dx;
    const cx = this.Wu / 2, cy = this.Hu / 2;
    const R = Math.hypot(this.Wu, this.Hu);
    const r = seeded(this.design.seed + this.tears.length * 31);
    const seam: Pt[] = [];
    for (let t = -R; t <= R; t += 6) seam.push([cx + nx * t + dx * (r() - 0.5) * 8, cy + ny * t + dy * (r() - 0.5) * 8]);
    const halfA: Pt[] = [...seam, [cx + nx * R + dx * R, cy + ny * R + dy * R], [cx - nx * R + dx * R, cy - ny * R + dy * R]];
    const halfB: Pt[] = [...seam, [cx + nx * R - dx * R, cy + ny * R - dy * R], [cx - nx * R - dx * R, cy - ny * R - dy * R]];
    for (const [poly, s] of [
      [halfA, 1],
      [halfB, -1],
    ] as const) {
      const p = this.makePiece(poly as Pt[], null, (dx * 700 + nx * 260 * s) * 1, (dy * 700 + ny * 260 * s) * 1 - 100, false);
      if (p) {
        p.vf = 0.35 + Math.random() * 0.3;
        p.vr = s * (0.8 + Math.random() * 0.6);
        this.pieces.push(p);
      }
    }
    this.phase = "clearing";
    this.clearT = 0;
    this.o.onSound?.("rustle", 1);
    this.o.onPhase?.("clearing");
  }

  // ------------------------------------------------------------ pointer
  private toUnits(e: PointerEvent): Pt {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.cw, y = ((e.clientY - r.top) / r.height) * this.ch;
    return [(x - this.ox) / this.u, (y - this.oy) / this.u];
  }

  private stickerAt(p: Pt) {
    for (let i = this.design.stickers.length - 1; i >= 0; i--) {
      const s = this.design.stickers[i];
      const r = stickerById(s.id).size * 0.55;
      if (Math.hypot(p[0] - s.x * this.Wu, p[1] - s.y * this.Hu) < r) return i;
    }
    return -1;
  }

  private nearRibbon(p: Pt) {
    if (this.design.tie === "none") return false;
    const [kx, ky] = this.knot();
    if (Math.hypot(p[0] - kx, p[1] - ky) < 120) return true;
    const def = ribbonById(this.design.ribbon);
    const reach = Math.max(18, def.width);
    if (Math.abs(p[1] - ky) < reach) return true;
    return this.design.tie === "cross" && Math.abs(p[0] - kx) < reach;
  }

  private hover = (e: PointerEvent) => {
    if (e.type === "pointerleave") this.canvas.style.cursor = "";
  };

  private down = (e: PointerEvent) => {
    const p = this.toUnits(e);
    if (this.o.mode === "edit") {
      const i = this.stickerAt(p);
      if (i < 0) return;
      const s = this.design.stickers[i];
      this.drag = { i, dx: p[0] - s.x * this.Wu, dy: p[1] - s.y * this.Hu, moved: 0, start: p };
      this.canvas.setPointerCapture(e.pointerId);
      this.paper = null;
      this.draw();
      return;
    }
    if (this.o.mode !== "open") return;
    if (this.phase === "wrapped" || this.phase === "untying") {
      if (!this.nearRibbon(p)) {
        this.o.onHint?.("pull the ribbon to untie it");
        return;
      }
      this.pull = { start: p };
      this.phase = "untying";
      this.canvas.setPointerCapture(e.pointerId);
      this.o.onSound?.("untie", 0.3);
      return;
    }
    if (this.phase === "tearing") {
      if (!this.inside(p, 30)) return;
      let s: Pt = p;
      // grab near an edge: start the tear from just outside it
      const d = [p[0], this.Wu - p[0], p[1], this.Hu - p[1]];
      const m = Math.min(...d);
      if (m < 60) {
        const k = d.indexOf(m);
        s = k === 0 ? [-8, p[1]] : k === 1 ? [this.Wu + 8, p[1]] : k === 2 ? [p[0], -8] : [p[0], this.Hu + 8];
      } else if (!this.paperAt(p[0], p[1])) return;
      this.active = { s, p, seed: Math.floor(Math.random() * 1e9) };
      this.canvas.setPointerCapture(e.pointerId);
      this.o.onSound?.("rustle", 0.4);
      this.draw();
    }
  };

  private inside(p: Pt, pad = 0) {
    return p[0] > -pad && p[1] > -pad && p[0] < this.Wu + pad && p[1] < this.Hu + pad;
  }

  private move = (e: PointerEvent) => {
    const p = this.toUnits(e);
    if (this.drag) {
      const s = this.design.stickers[this.drag.i];
      s.x = (p[0] - this.drag.dx) / this.Wu;
      s.y = (p[1] - this.drag.dy) / this.Hu;
      this.drag.moved = Math.max(this.drag.moved, Math.hypot(p[0] - this.drag.start[0], p[1] - this.drag.start[1]));
      this.draw();
      return;
    }
    if (this.pull) {
      const dx = p[0] - this.pull.start[0], dy = p[1] - this.pull.start[1];
      const d = Math.hypot(dx, dy);
      this.slack = Math.min(1, d / 170);
      const k = Math.min(1, 28 / Math.max(1, d));
      this.tug = [dx * 0.22 * k * Math.min(1, d / 40), dy * 0.22 * k * Math.min(1, d / 40)];
      if (d > 2) this.slide = { t: 0, dx: dx / d, dy: dy / d };
      if (this.slack >= 1) this.untie();
      else this.draw();
      return;
    }
    if (this.active) {
      this.active.p = p;
      this.draw();
      return;
    }
    if (this.o.mode === "edit") this.canvas.style.cursor = this.stickerAt(p) >= 0 ? "grab" : "";
    else if (this.o.mode === "open")
      this.canvas.style.cursor =
        this.phase === "tearing" && this.inside(p) ? "grab" : (this.phase === "wrapped" || this.phase === "untying") && this.nearRibbon(p) ? "grab" : "";
  };

  private up = (e: PointerEvent) => {
    if (this.canvas.hasPointerCapture?.(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (this.drag) {
      const i = this.drag.i;
      const s = this.design.stickers[i];
      const off = s.x < -0.08 || s.x > 1.08 || s.y < -0.06 || s.y > 1.06;
      if (this.drag.moved < 4) s.r = (s.r + 30) % 360;
      if (off) this.design.stickers.splice(i, 1);
      else {
        s.x = Math.max(0.02, Math.min(0.98, s.x));
        s.y = Math.max(0.02, Math.min(0.98, s.y));
        this.o.onSound?.("pop", 0.5);
      }
      this.drag = null;
      this.paper = null;
      this.o.onDesign?.({ ...this.design, stickers: this.design.stickers.map((x) => ({ ...x })) });
      this.draw();
      return;
    }
    if (this.pull) {
      this.pull = null;
      if (this.phase === "untying") {
        this.o.onHint?.("keep pulling");
        this.springBack = true;
        this.animate();
      }
      return;
    }
    if (this.active) this.commitActive();
  };
  private springBack = false;

  // ------------------------------------------------------------ actions
  addSticker(id: StickerId) {
    const r = seeded(Date.now() & 0xffff);
    const [kx, ky] = this.knot();
    let best: PlacedSticker | null = null;
    let bestScore = -Infinity;
    for (let k = 0; k < 40; k++) {
      const s: PlacedSticker = { id, x: 0.14 + r() * 0.72, y: 0.1 + r() * 0.8, r: Math.round((r() - 0.5) * 50) };
      const px = s.x * this.Wu, py = s.y * this.Hu;
      let score = Math.min(Math.hypot(px - kx, py - ky) - 110, 80);
      for (const o of this.design.stickers) score = Math.min(score, Math.hypot(px - o.x * this.Wu, py - o.y * this.Hu) - 50);
      if (this.design.tie !== "none") score = Math.min(score, Math.abs(px - kx) - 24, Math.abs(py - ky) - 24);
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    this.design.stickers.push(best!);
    this.paper = null;
    this.o.onSound?.("pop", 0.7);
    this.o.onDesign?.({ ...this.design, stickers: this.design.stickers.map((x) => ({ ...x })) });
    this.draw();
  }

  untie() {
    if (this.phase !== "wrapped" && this.phase !== "untying") return;
    this.pull = null;
    this.springBack = false;
    this.slack = 1;
    this.phase = "sliding";
    this.slide.t = 0;
    if (Math.hypot(this.slide.dx, this.slide.dy) < 0.5) this.slide = { t: 0, dx: 0.55, dy: 0.84 };
    this.o.onSound?.("swish", 1);
    this.o.onPhase?.("sliding");
    this.animate();
  }

  // Untie it for me: pull the bow loose, then let the ribbon slide away.
  autoUntie() {
    if (this.phase !== "wrapped" && this.phase !== "untying") return;
    this.autoPull = 0.0001;
    this.slide = { t: 0, dx: 0.55, dy: 0.84 };
    this.phase = "untying";
    this.o.onSound?.("untie", 0.6);
    this.animate();
  }
  private autoPull = 0;

  // Tear it for me: three strips from the edges, then the rest.
  autoTear() {
    if (this.phase !== "tearing") return;
    const r = seeded(this.design.seed + 101 + this.tears.length);
    const plan: { s: Pt; e: Pt }[] = [];
    const W = this.Wu, H = this.Hu;
    plan.push({ s: [W * (0.75 + r() * 0.15), -8], e: [W * (0.1 + r() * 0.1), H * 1.0] });
    plan.push({ s: [-8, H * (0.2 + r() * 0.15)], e: [W * 1.1, H * (0.55 + r() * 0.2)] });
    plan.push({ s: [W * (0.15 + r() * 0.2), H + 8], e: [W * (0.85 + r() * 0.1), -H * 0.05] });
    this.autoPlan = plan;
    this.autoStep();
  }
  private autoPlan: { s: Pt; e: Pt }[] = [];
  private autoTween: { s: Pt; e: Pt; t: number } | null = null;
  private autoStep() {
    if (this.phase !== "tearing") return;
    const next = this.autoPlan.shift();
    if (!next) {
      this.clearAll();
      this.animate();
      return;
    }
    this.active = { s: next.s, p: next.s, seed: Math.floor(Math.random() * 1e9) };
    this.autoTween = { ...next, t: 0 };
    this.o.onSound?.("rustle", 0.4);
    this.animate();
  }

  // For the lab page: freeze the parcel in a given moment.
  debug(state: "pull" | "flap" | "torn" | "open") {
    const W = this.Wu, H = this.Hu;
    if (state === "pull") {
      this.phase = "untying";
      this.slack = 0.55;
      this.tug = [8, 12];
    } else {
      this.phase = "tearing";
      if (state === "flap") this.active = { s: [W * 0.82, -8], p: [W * 0.05, H * 0.62], seed: 7 };
      if (state === "torn" || state === "open") {
        for (const [s, p, seed] of [
          [[W * 0.85, -8], [W * 0.1, H * 0.9], 3],
          [[-8, H * 0.3], [W * 1.05, H * 0.62], 4],
        ] as [Pt, Pt, number][]) {
          this.active = { s, p, seed };
          this.commitActive();
        }
        this.pieces = [];
      }
      if (state === "open") {
        this.phase = "open";
        this.vinyl = 1;
      }
    }
    this.draw();
  }

  rewrap() {
    this.phase = this.design.tie === "none" ? "tearing" : "wrapped";
    this.slack = 0;
    this.tug = [0, 0];
    this.tears = [];
    this.pieces = [];
    this.active = null;
    this.vinyl = 0;
    this.openT = 0;
    this.grid.fill(1);
    this.paper = null;
    this.autoPlan = [];
    this.autoTween = null;
    this.o.onPhase?.(this.phase);
    this.draw();
  }

  // ------------------------------------------------------------ animation
  private animate() {
    if (this.raf) return;
    this.last = -1;
    const tick = (now: number) => {
      this.raf = 0;
      if (this.destroyed) return;
      // Frame timestamps can be earlier than when the frame was asked for, so
      // the first frame starts the clock and time never runs backwards.
      const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
      const more = this.step(dt);
      this.draw();
      if (more) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private step(dt: number): boolean {
    let more = false;
    if (this.autoPull > 0 && this.phase === "untying") {
      this.autoPull += dt / 0.9;
      this.slack = ease(this.autoPull);
      this.tug = [Math.sin(this.autoPull * Math.PI) * 10, Math.sin(this.autoPull * Math.PI) * 14];
      if (this.autoPull >= 1) {
        this.autoPull = 0;
        this.untie();
      }
      more = true;
    }
    if (this.springBack && this.phase === "untying") {
      this.slack *= Math.pow(0.0015, dt);
      this.tug = [this.tug[0] * Math.pow(0.002, dt), this.tug[1] * Math.pow(0.002, dt)];
      if (this.slack < 0.01) {
        this.slack = 0;
        this.tug = [0, 0];
        this.springBack = false;
        this.phase = "wrapped";
      } else more = true;
    }
    if (this.phase === "sliding") {
      this.slide.t += dt / 0.85;
      if (this.slide.t >= 1) {
        this.phase = "tearing";
        this.o.onPhase?.("tearing");
        this.o.onHint?.("now tear the paper off");
      } else more = true;
    }
    if (this.autoTween) {
      const a = this.autoTween;
      a.t += dt / 0.42;
      const k = ease(a.t);
      if (this.active) this.active.p = [a.s[0] + (a.e[0] - a.s[0]) * k, a.s[1] + (a.e[1] - a.s[1]) * k];
      if (a.t >= 1) {
        this.autoTween = null;
        if (this.active) this.commitActive();
        if (this.phase === "tearing") setTimeout(() => this.autoStep(), 140);
      }
      more = true;
    }
    for (const p of this.pieces) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
      p.vx *= Math.pow(0.6, dt);
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      p.scale += dt * 0.12;
      p.life -= dt / 1.1;
    }
    this.pieces = this.pieces.filter((p) => p.life > 0);
    if (this.pieces.length) more = true;
    if (this.phase === "clearing") {
      this.clearT += dt;
      if (this.clearT > 0.35) {
        this.phase = "open";
        this.openT = 0;
        this.o.onPhase?.("open");
      }
      more = true;
    }
    if (this.phase === "open" && this.o.medium === "music" && this.vinyl < 1) {
      this.openT += dt;
      this.vinyl = ease(Math.max(0, this.openT - 0.35) / 1.1);
      more = true;
    }
    return more;
  }
}

export { PAPERS, RIBBONS };
