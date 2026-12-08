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
import { seeded, makeCanvas, valueNoise, range } from "./rand.ts";
import { crumple, drawScrap, stepScrap, type Scrap } from "./scrap.ts";
import { LIGHT } from "./light.ts";
import { paperGL, hexRgb, type Camera, type Mesh, type PaperGL } from "./gl.ts";
import { gridFor, peelAt, peelMesh, Scrap3D, type Peel, type Pose } from "./piece.ts";
import { createStage, type Stage, type StageGift, type StageState } from "./bubbbly/stage.js";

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

// Gifts come in paper only: no ribbon to untie, you tear straight in. (The
// ribbon drawing stays for the lab and for anything already stored with one.)
export const DEFAULT_DESIGN: Design = { paper: "apollo", ribbon: "cranberry", tie: "none", stickers: [], to: "", from: "", seed: 1 };

type Pt = [number, number];
type Tear = { poly: Pt[]; seed: number };
type Active = { s: Pt; p: Pt; seed: number; edge: boolean };

// The torn strip is drawn in its own frame: half its height, and how far its
// rounded ends reach past where the tear started and stopped (parcel units).
const STRIP_HALF = 100;
const STRIP_CAP = 70;
// The camera is this far above the parcel (units): lifted paper grows a little.
const CAMERA = 1100;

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

// Whether this browser can draw with WebGL2 at all (asked once, quietly).
let webgl2: boolean | null = null;
function hasWebGL2() {
  if (webgl2 === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl2 = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}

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
  private scraps: Scrap[] = [];
  private texA: HTMLCanvasElement | null = null;
  private texB: HTMLCanvasElement | null = null;
  private active: Active | null = null;
  // torn pieces in 3D (when WebGL2 is there), and the layer they're drawn into
  private pieces: Scrap3D[] = [];
  private layer: HTMLCanvasElement | null = null;
  private layerDirty = true;
  private flapTex: WebGLTexture | null = null;
  // Once the ribbon's off, Ann Nguyen's stage (bubbbly) does the tearing, in a
  // layer over this canvas; without WebGL2 the parcel tears its own paper.
  private stage: Stage | null = null;
  private stageEl: HTMLDivElement | null = null;
  private stageBox: HTMLDivElement | null = null;
  private stageState: StageState | null = null;
  private stageFailed = false;
  private ripAt = 0;
  private debugging = false;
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
    this.dropStage();
    this.dropPieces();
    paperGL()?.free(this.flapTex);
    this.flapTex = null;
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
    this.layerDirty = true;
    this.placeBox();
    this.draw();
    if (this.phase === "tearing") this.toStage();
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
    // no 3D until there's paper to tear (the counter never needs it)
    const gl = this.o.mode === "open" && (this.phase === "tearing" || this.phase === "clearing" || open) ? paperGL() : null;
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

    {
      // the paper, or what's left of it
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
      if (this.active) this.drawActiveRim(ctx);
    }
    if (gl) this.drawPieces(ctx, gl);
    else for (const sc of this.scraps) drawScrap(ctx, sc, this.u);
    if (this.active) {
      if (gl) this.drawFlap3D(ctx, gl);
      else this.drawCurl(ctx);
    }

    if (this.design.tie !== "none" && (this.phase === "wrapped" || this.phase === "untying" || this.phase === "sliding")) this.drawRibbon(ctx);

    // a sticker being dragged floats above everything
    if (this.drag) this.drawSticker(ctx, this.design.stickers[this.drag.i], 0, 0, true);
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

  // A torn strip from s to f with ragged edges that wander: widest where it
  // was first grabbed (a bite out of the edge, if it started there), then
  // narrowing as it runs. The same seed gives the same edges however long it
  // gets, so the strip grows smoothly as it's pulled.
  private tearPoly(s: Pt, f: Pt, seed: number, edge = false): Pt[] {
    const r = seeded(seed);
    const nA = valueNoise(seed), nB = valueNoise(seed + 9), nM = valueNoise(seed + 23);
    const dx = f[0] - s[0], dy = f[1] - s[1];
    const L = Math.max(1, Math.hypot(dx, dy));
    const tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
    const HW = 34;
    const flare = (t: number) => 1 + (edge ? 0.9 : 0.3) * Math.exp(-t / (edge ? 45 : 30));
    const mid = (t: number) => 20 * nM(t / 90 + 0.37, 0.61) * Math.min(1, t / 40);
    const lim = STRIP_HALF - 4;
    const width = (t: number, side: number) => Math.min(lim - Math.abs(mid(t)), HW * flare(t) * (1 + 0.38 * (side ? nA(t / 50, 0.5) : nB(t / 44, 3.1))));
    const jag = () => (r() - 0.5) * 2.6 + (r() < 0.1 ? (r() - 0.5) * 5 : 0);
    const capEnd = HW * 0.75;
    const Lc = Math.max(0, L - capEnd);
    const left: Pt[] = [], right: Pt[] = [];
    for (let t = 0; t <= Lc; t += 3) {
      const m = mid(t);
      const wl = m + width(t, 1) + jag(), wr = -m + width(t, 0) + jag();
      left.push([s[0] + tx * t + nx * wl, s[1] + ty * t + ny * wl]);
      right.push([s[0] + tx * t - nx * wr, s[1] + ty * t - ny * wr]);
    }
    // rounded ends, `along` deep, from the left edge round to the right
    const cap = (t: number, dir: number, along: number): Pt[] => {
      const out: Pt[] = [];
      const m = mid(t), wl = width(t, 1), wr = width(t, 0);
      const steps = 12;
      for (let k = 1; k < steps; k++) {
        const a = (Math.PI * k) / steps;
        const side = Math.cos(a);
        const across = m + (side > 0 ? wl : wr) * side;
        const depth = along * Math.sin(a) * (0.8 + 0.2 * Math.sin(k * 1.7 + seed)) + jag();
        out.push([s[0] + tx * (t + dir * depth) + nx * across, s[1] + ty * (t + dir * depth) + ny * across]);
      }
      return out;
    };
    const endCap = cap(Lc, 1, capEnd);
    const startCap = cap(0, -1, HW * flare(0) * 0.8).reverse();
    return [...left, ...endCap, ...right.reverse(), ...startCap];
  }
  // The pull from s to p: the paper rolls back over a small curl (radius R) at
  // the tear front, so the front sits a little past halfway: the curl uses up
  // pi*R of the strip, and the loose end has to reach the pointer.
  private curlOf(s: Pt, p: Pt) {
    const dx = p[0] - s[0], dy = p[1] - s[1];
    const L = Math.hypot(dx, dy);
    const d: Pt = L > 0 ? [dx / L, dy / L] : [1, 0];
    const R = Math.max(4, Math.min(26, L * 0.13));
    return { L, d, R, tF: (L + Math.PI * R) / 2, ang: Math.atan2(d[1], d[0]) };
  }

  private activePoly(): Pt[] {
    const a = this.active!;
    const c = this.curlOf(a.s, a.p);
    return this.tearPoly(a.s, [a.s[0] + c.d[0] * c.tF, a.s[1] + c.d[1] * c.tF], a.seed, a.edge);
  }

  // The torn strip in its own frame (x along the pull from s, y across it),
  // print side up, with white fibres along its torn edges.
  private stripTex(into: HTMLCanvasElement | null, s: Pt, ang: number, poly: Pt[], x0: number, x1: number, su = this.u): HTMLCanvasElement {
    const u = this.u;
    const w = Math.max(2, Math.ceil((x1 - x0) * su)), h = Math.ceil(STRIP_HALF * 2 * su);
    const c = into && into.width === w && into.height === h ? into : makeCanvas(w, h);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(-x0 * su, STRIP_HALF * su);
    ctx.rotate(-ang);
    ctx.scale(su / u, su / u);
    ctx.translate(-s[0] * u, -s[1] * u);
    const path = this.polyPath(poly);
    ctx.clip(path);
    ctx.drawImage(this.buildPaper(), 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.strokeStyle = paperById(this.design.paper).edge;
    ctx.lineWidth = 5 * u;
    ctx.lineJoin = "round";
    ctx.stroke(path);
    ctx.restore();
    return c;
  }

  // The plain side of a piece, with the print showing faintly through.
  private backOf(front: HTMLCanvasElement, into: HTMLCanvasElement | null): HTMLCanvasElement {
    const c = into && into.width === front.width && into.height === front.height ? into : makeCanvas(front.width, front.height);
    const ctx = c.getContext("2d")!;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(front, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = paperById(this.design.paper).back;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = 0.13;
    ctx.drawImage(front, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return c;
  }

  // Draw the strip's columns from t = tsA down to t = tsB (strip units) so that
  // tsA lands at xoA and tsB at xoB: the strip is turned over, so it runs backwards.
  private mirrorDraw(fc: CanvasRenderingContext2D, tex: HTMLCanvasElement, x0: number, tsA: number, tsB: number, xoA: number, xoB: number) {
    const u = this.u;
    const sw = (tsA - tsB) * u, dw = (xoB - xoA) * u;
    if (sw <= 0.01 || dw <= 0.01) return;
    fc.save();
    fc.translate(xoB * u, 0);
    fc.scale(-dw / sw, 1);
    fc.drawImage(tex, (tsB - x0) * u, 0, sw, tex.height, 0, -STRIP_HALF * u, sw, tex.height);
    fc.restore();
  }

  // The strip being pulled back: it curls up at the tear front and lies back
  // over the paper, plain side up, out to the pointer.
  private drawCurl(ctx: CanvasRenderingContext2D) {
    const a = this.active!;
    const { L, R, tF, ang } = this.curlOf(a.s, a.p);
    if (L < 4) return;
    const u = this.u;
    const x0 = -STRIP_CAP;
    const maxLen = Math.hypot(this.Wu, this.Hu) + STRIP_CAP * 2 + 40;
    this.texA = this.stripTex(this.texA, a.s, ang, this.activePoly(), x0, maxLen);
    this.texB = this.backOf(this.texA, this.texB);
    const tex = this.texB;

    if (!this.scratch || this.scratch.width !== this.cw || this.scratch.height !== this.ch) this.scratch = makeCanvas(this.cw, this.ch);
    const fc = this.scratch.getContext("2d")!;
    fc.setTransform(1, 0, 0, 1, 0, 0);
    fc.globalCompositeOperation = "source-over";
    fc.clearRect(0, 0, this.cw, this.ch);
    fc.translate(this.ox + a.s[0] * u, this.oy + a.s[1] * u);
    fc.rotate(ang);

    // the flat part, lying back over the paper: t runs from the curl to the loose end
    const flat = tF - Math.PI * R;
    this.mirrorDraw(fc, tex, x0, flat, x0, tF, L - x0);
    // the curl: the upper half of a roll, sliced finely
    const lt = LIGHT[0] * Math.cos(ang) + LIGHT[1] * Math.sin(ang), lz = LIGHT[2];
    const hn = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
    const ht = lt / hn, hz = (LIGHT[2] + 1) / hn;
    const N = Math.max(8, Math.ceil((R * u) / 1.2));
    const shades: { x0: number; x1: number; k: number }[] = [];
    for (let k = 0; k < N; k++) {
      const f0 = Math.PI / 2 + ((Math.PI / 2) * k) / N, f1 = Math.PI / 2 + ((Math.PI / 2) * (k + 1)) / N;
      const xo0 = tF - R * Math.sin(f0), xo1 = tF - R * Math.sin(f1);
      this.mirrorDraw(fc, tex, x0, tF - R * f0, tF - R * f1, xo0, xo1 + 0.5 / u);
      const fm = (f0 + f1) / 2;
      const nt = -Math.sin(fm), nz = -Math.cos(fm);
      const spec = Math.max(0, Math.pow(Math.max(0, nt * ht + nz * hz), 14) - Math.pow(hz, 14)) * 0.9;
      const lit = Math.max(0.12, nt * lt + nz * lz) / lz + spec;
      shades.push({ x0: xo0, x1: xo1 + 0.5 / u, k: lit });
    }
    fc.globalCompositeOperation = "source-atop";
    for (const sh of shades) {
      fc.fillStyle = sh.k < 1 ? `rgba(45,28,12,${Math.min(0.6, (1 - sh.k) * 0.7)})` : `rgba(255,255,255,${Math.min(0.6, (sh.k - 1) * 0.8)})`;
      fc.fillRect(sh.x0 * u, -STRIP_HALF * u, (sh.x1 - sh.x0) * u, STRIP_HALF * 2 * u);
    }
    // where the flat part leaves the top of the curl, and a soft fall-off along it
    const g = fc.createLinearGradient(tF * u, 0, (L - x0) * u, 0);
    g.addColorStop(0, "rgba(255,255,255,0.28)");
    g.addColorStop(0.06, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(40,25,10,0.08)");
    fc.fillStyle = g;
    fc.fillRect(tF * u, -STRIP_HALF * u, (L - x0 - tF) * u, STRIP_HALF * 2 * u);
    fc.globalCompositeOperation = "source-over";

    this.drawHoleShade(ctx);

    // lifted off the paper, so it casts a shadow down and away from the light
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowColor = "rgba(30,15,5,0.38)";
    ctx.shadowBlur = (6 + R * 0.5) * u;
    ctx.shadowOffsetX = (2 + R * 0.35) * u;
    ctx.shadowOffsetY = (3 + R * 0.6) * u;
    ctx.drawImage(this.scratch, 0, 0);
    ctx.restore();
  }

  // The roll overhangs the hole: a soft shadow on what's inside, just under its edge.
  private drawHoleShade(ctx: CanvasRenderingContext2D) {
    const a = this.active!;
    const { R, tF, ang } = this.curlOf(a.s, a.p);
    const u = this.u;
    ctx.save();
    ctx.clip(this.polyPath(this.activePoly()));
    ctx.translate(a.s[0] * u, a.s[1] * u);
    ctx.rotate(ang);
    const og = ctx.createLinearGradient((tF - R - 16) * u, 0, (tF - R + 2) * u, 0);
    og.addColorStop(0, "rgba(30,15,5,0)");
    og.addColorStop(1, "rgba(30,15,5,0.38)");
    ctx.fillStyle = og;
    ctx.fillRect((tF - R - 16) * u, -STRIP_HALF * u, 18 * u, STRIP_HALF * 2 * u);
    ctx.restore();
  }

  // ------------------------------------------------------------ paper in 3D
  private camera(): Camera {
    return { cw: this.cw, ch: this.ch, ox: this.ox, oy: this.oy, u: this.u, cx: this.Wu / 2, cy: this.Hu / 2, D: CAMERA };
  }

  private look() {
    return { back: hexRgb(paperById(this.design.paper).back), bleed: 0.3 };
  }

  // The device-pixel box a mesh lands in, or null if it's off the canvas.
  private rectOf(c: Camera, pos: Float32Array): [number, number, number, number] | null {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      const w = 1 - pos[i + 2] / c.D;
      const x = c.ox + c.u * (c.cx + (pos[i] - c.cx) / w), y = c.oy + c.u * (c.cy + (pos[i + 1] - c.cy) / w);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const X0 = Math.max(0, Math.floor(x0 - 3)), Y0 = Math.max(0, Math.floor(y0 - 3));
    const X1 = Math.min(c.cw, Math.ceil(x1 + 3)), Y1 = Math.min(c.ch, Math.ceil(y1 + 3));
    return X1 > X0 && Y1 > Y0 ? [X0, Y0, X1 - X0, Y1 - Y0] : null;
  }

  // How the strip being pulled sits: see peelAt.
  private peelOf(a: Active, c: ReturnType<Parcel["curlOf"]>, texW: number): Peel {
    const r = seeded(a.seed + 5);
    const qm = Math.max(1, c.tF - Math.PI * c.R + STRIP_CAP);
    return {
      s: a.s,
      d: c.d,
      tF: c.tF,
      R: c.R,
      x0: -STRIP_CAP,
      H: STRIP_HALF,
      texW,
      lift: Math.min(34, qm * 0.14),
      twist: (r() < 0.5 ? -1 : 1) * range(r, 0.12, 0.3),
      cup: 5,
    };
  }

  private flapLen() {
    return Math.hypot(this.Wu, this.Hu) + STRIP_CAP * 2 + 40;
  }

  // The strip being pulled, in 3D: rolled over at the tear, plain side up.
  private drawFlap3D(ctx: CanvasRenderingContext2D, gl: PaperGL) {
    const a = this.active!;
    const c = this.curlOf(a.s, a.p);
    if (c.L < 4) return;
    const su = Math.min(this.u, 1.5);
    this.texA = this.stripTex(this.texA, a.s, c.ang, this.activePoly(), -STRIP_CAP, this.flapLen(), su);
    this.flapTex = gl.texture(this.texA, this.flapTex);
    const peel = this.peelOf(a, c, this.texA.width / su);
    const mesh: Mesh = peelMesh(peel);
    const cam = this.camera();
    const rect = this.rectOf(cam, mesh.pos);
    this.drawHoleShade(ctx);
    if (!rect) return;
    gl.render(cam, rect, mesh, this.flapTex, this.look());
    const h = 2 * c.R + peel.lift * 0.5;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowColor = "rgba(30,15,5,0.34)";
    ctx.shadowBlur = (5 + h * 0.3) * this.u;
    ctx.shadowOffsetX = (2 + h * 0.2) * this.u;
    ctx.shadowOffsetY = (3 + h * 0.38) * this.u;
    ctx.drawImage(gl.canvas, rect[0], rect[1], rect[2], rect[3], rect[0], rect[1], rect[2], rect[3]);
    ctx.restore();
  }

  // Torn-off pieces, each with its own shadow, kept in a layer that's only
  // redrawn while something's moving.
  private drawPieces(ctx: CanvasRenderingContext2D, gl: PaperGL) {
    if (!this.pieces.length) return;
    if (!this.layer || this.layer.width !== this.cw || this.layer.height !== this.ch) {
      this.layer = makeCanvas(this.cw, this.ch);
      this.layerDirty = true;
    }
    if (this.layerDirty) {
      const lc = this.layer.getContext("2d")!;
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, this.cw, this.ch);
      const cam = this.camera();
      const look = this.look();
      for (const pc of this.pieces) {
        pc.glTex ??= gl.texture(pc.tex);
        const rect = this.rectOf(cam, pc.pos);
        if (!rect) continue;
        gl.render(cam, rect, pc.mesh, pc.glTex, look);
        const h = pc.height();
        lc.save();
        lc.shadowColor = "rgba(30,15,5,0.3)";
        lc.shadowBlur = (6 + h * 0.3) * this.u;
        lc.shadowOffsetX = (2 + h * 0.2) * this.u;
        lc.shadowOffsetY = (3 + h * 0.36) * this.u;
        lc.drawImage(gl.canvas, rect[0], rect[1], rect[2], rect[3], rect[0], rect[1], rect[2], rect[3]);
        lc.restore();
      }
      this.layerDirty = false;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.layer, 0, 0);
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
    // the torn edge shows the paper's white core, with a little of the print in it
    ctx.globalCompositeOperation = "source-atop";
    ctx.strokeStyle = def.edge;
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 8 * this.u;
    ctx.stroke(path);
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 4.6 * this.u;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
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

  // Without WebGL: a torn piece becomes a flat crumpled sprite that settles at
  // `land`, or (no `land`) goes to the table beside the gift.
  private addScrap(front: HTMLCanvasElement, flat: HTMLCanvasElement, at: Pt, rot: number, side: number, near: number, seed: number, delay = 0, dur = 0.6, land?: Pt) {
    const u = this.u;
    const r = seeded(seed);
    const leftRoom = this.ox / u, rightRoom = (this.cw - this.ox) / u - this.Wu;
    const room = side > 0 ? rightRoom : leftRoom;
    // scrunched up small: a long strip crumples to a fraction of its length
    const sx = Math.min(0.38, (Math.max(100, this.Wu * 0.33) * u) / front.width);
    const sy = Math.min(0.72, Math.max(0.42, sx * 1.5), (Math.max(90, this.Hu * 0.3) * u) / front.height);
    const crumpled = crumple(front, paperById(this.design.paper).back, seed, u, sx, sy);
    const cwU = crumpled.width / u;
    const leave = !land && room < cwU * 0.6;
    const x1 = land
      ? land[0]
      : leave
        ? side > 0
          ? this.Wu + room + cwU
          : -room - cwU
        : side > 0
          ? this.Wu + Math.min(room - cwU * 0.45, cwU * 0.5 + 12 + r() * Math.max(0, room - cwU - 20))
          : -Math.min(room - cwU * 0.45, cwU * 0.5 + 12 + r() * Math.max(0, room - cwU - 20));
    const y1 = land ? land[1] : Math.max(cwU * 0.3, Math.min(this.Hu - cwU * 0.3, near + (r() - 0.5) * 120));
    this.scraps.push({
      flat,
      crumpled,
      fw: flat.width,
      fh: flat.height,
      x0: at[0],
      y0: at[1],
      r0: rot,
      x1,
      y1: leave ? y1 + 60 : y1,
      r1: rot + (r() - 0.5) * 1.6,
      t: 0,
      delay,
      dur,
      leave,
      life: 1,
    });
  }

  private commitActive() {
    const a = this.active!;
    this.active = null;
    const c = this.curlOf(a.s, a.p);
    if (c.L < 16) {
      this.draw();
      return;
    }
    const front: Pt = [a.s[0] + c.d[0] * c.tF, a.s[1] + c.d[1] * c.tF];
    const poly = this.tearPoly(a.s, front, a.seed, a.edge);
    const x0 = -STRIP_CAP, x1 = c.tF + 4;
    const piece = this.stripTex(null, a.s, c.ang, poly, x0, x1);
    // it crumples up where it came away, over the end of the tear
    const r = seeded(a.seed + 77);
    const restT = Math.max(c.tF * 0.55, c.tF - 34);
    const off = range(r, -8, 8);
    const rest: Pt = [a.s[0] + c.d[0] * restT - c.d[1] * off, a.s[1] + c.d[1] * restT + c.d[0] * off];
    const gl = paperGL();
    if (gl) {
      const grid = gridFor(piece, this.u, x0, -STRIP_HALF, 5);
      if (grid.n) {
        const pc = new Scrap3D(piece, grid, a.seed, { x: rest[0], y: rest[1], rot: c.ang + range(r, -0.6, 0.6) });
        pc.foldDur = 0.2;
        pc.startDur = 0.11;
        // every point starts where it was in the strip as it was let go
        const peel = this.peelOf(a, c, 1);
        const start = new Float32Array(grid.n * 3);
        for (let i = 0; i < grid.n; i++) peelAt(peel, grid.mx[i], grid.my[i], start, i * 3);
        pc.start = start;
        pc.update();
        this.pieces.push(pc);
        this.layerDirty = true;
      }
    } else {
      const back = this.backOf(piece, null);
      const flat = makeCanvas(back.width, back.height);
      const fctx = flat.getContext("2d")!;
      fctx.translate(back.width, 0);
      fctx.scale(-1, 1);
      fctx.drawImage(back, 0, 0);
      const mid = c.L - (x0 + x1) / 2;
      const at: Pt = [a.s[0] + c.d[0] * mid, a.s[1] + c.d[1] * mid];
      this.addScrap(piece, flat, at, c.ang, 1, a.p[1], a.seed, 0, 0.35, rest);
    }

    const tear = { poly, seed: a.seed };
    this.tears.push(tear);
    if (this.paper) this.applyTear(this.paper.getContext("2d")!, tear);
    this.cover(poly);
    this.o.onSound?.("tear", Math.min(1, c.L / 300));
    this.lastDir = c.d;
    if (this.revealed() > 0.5 || this.tears.length >= 6) this.clearAll();
    else this.o.onHint?.("keep going, tear it all off");
    this.animate();
  }
  private lastDir: Pt = [0.6, 0.8];

  // The middle of the paper, out to a ragged line a little way in from the
  // edges (and in places right off them): what comes away at the end.
  private clearBlob(): Pt[] {
    const r = seeded(this.design.seed * 5 + this.tears.length);
    const n = valueNoise(this.design.seed * 3 + this.tears.length);
    const W = this.Wu, H = this.Hu;
    const P = 2 * (W + H);
    const pts: Pt[] = [];
    for (let s = 0; s < P; s += 4) {
      let x: number, y: number, ix: number, iy: number;
      if (s < W) [x, y, ix, iy] = [s, 0, 0, 1];
      else if (s < W + H) [x, y, ix, iy] = [W, s - W, -1, 0];
      else if (s < 2 * W + H) [x, y, ix, iy] = [W - (s - W - H), H, 0, -1];
      else [x, y, ix, iy] = [0, H - (s - 2 * W - H), 1, 0];
      const m = Math.max(-14, Math.min(46, 14 + 34 * n(s / 55, 0.5))) + (r() - 0.5) * 3;
      pts.push([x + ix * m, y + iy * m]);
    }
    return pts;
  }

  // Somewhere on the table beside the gift for each of these, spread out down
  // each side. Where there's no room they hang off the edge of the picture.
  private tableSpots(items: { x: number; y: number; size: number }[], seed: number): Pose[] {
    const u = this.u;
    const r = seeded(seed);
    const room = [this.ox / u, (this.cw - this.ox) / u - this.Wu];
    const top = this.oy / u, bottom = (this.ch - this.oy) / u - this.Hu;
    const out: Pose[] = new Array(items.length);
    for (const side of [0, 1]) {
      const mine = items.map((it, i) => ({ ...it, i })).filter((it) => (it.x < this.Wu / 2 ? 0 : 1) === side);
      mine.sort((p, q) => p.y - q.y);
      mine.forEach((it, j) => {
        // half its width however it ends up turned, and its shadow: it stays
        // inside the picture when there's room for it
        const he = it.size * 0.72 + 10;
        const gap = 4 + r() * Math.max(0, room[side] - 2 * he - 8);
        const x = side ? this.Wu + gap + he : -(gap + he);
        const lo = Math.min(he - top, this.Hu / 2), hi = Math.max(this.Hu + bottom - he, this.Hu / 2);
        const y = Math.max(lo, Math.min(hi, ((this.Hu + 40) * (j + 0.5)) / mine.length - 20 + (r() - 0.5) * 30));
        out[it.i] = { x, y, rot: (r() - 0.5) * 2.6 };
      });
    }
    return out;
  }

  // Whatever's left in the middle comes away in a few big pieces that crumple
  // up as they're tossed onto the table, along with the scraps; ragged bits
  // stay stuck round the edges.
  private clearAll() {
    if (this.phase === "clearing" || this.phase === "open") return;
    const u = this.u;
    const [dx, dy] = this.lastDir;
    const nx = -dy, ny = dx;
    const ang = Math.atan2(dy, dx);
    const cx = this.Wu / 2, cy = this.Hu / 2;
    const R = Math.hypot(this.Wu, this.Hu);
    const ext = Math.abs(nx) * this.Wu + Math.abs(ny) * this.Hu;
    const along = Math.abs(dx) * this.Wu + Math.abs(dy) * this.Hu;
    const r = seeded(this.design.seed + this.tears.length * 31);
    const seam = (o: number): Pt[] => {
      const pts: Pt[] = [];
      for (let t = -R; t <= R; t += 5) pts.push([cx + dx * t + nx * (o + (r() - 0.5) * 7), cy + dy * t + ny * (o + (r() - 0.5) * 7)]);
      return pts;
    };
    const line = (o: number): Pt[] => [
      [cx - dx * R + nx * o, cy - dy * R + ny * o],
      [cx + dx * R + nx * o, cy + dy * R + ny * o],
    ];
    const offs = [-R, -ext / 6, ext / 6, R];
    const blob = this.clearBlob();
    const blobPath = this.polyPath(blob);
    const paper = this.buildPaper();
    const def = paperById(this.design.paper);
    const gl = paperGL();
    const fresh: Scrap3D[] = [];
    for (let i = 0; i < 3; i++) {
      const lo = Math.abs(offs[i]) === R ? line(offs[i]) : seam(offs[i]);
      const hi = Math.abs(offs[i + 1]) === R ? line(offs[i + 1]) : seam(offs[i + 1]);
      const band: Pt[] = [...lo, ...[...hi].reverse()];
      // the piece in its own frame: x along the last pull from the middle, y across
      const xa = -along / 2 - 6, xb = along / 2 + 6;
      const ya = Math.max(-ext / 2, offs[i]) - 6, yb = Math.min(ext / 2, offs[i + 1]) + 6;
      const tex = makeCanvas((xb - xa) * u, (yb - ya) * u);
      const tc = tex.getContext("2d")!;
      tc.translate(-xa * u, -ya * u);
      tc.rotate(-ang);
      tc.translate(-cx * u, -cy * u);
      const bandPath = this.polyPath(band);
      tc.save();
      tc.clip(blobPath);
      tc.clip(bandPath);
      tc.drawImage(paper, 0, 0);
      tc.globalCompositeOperation = "source-atop";
      tc.strokeStyle = def.edge;
      tc.lineWidth = 5 * u;
      tc.lineJoin = "round";
      tc.stroke(blobPath);
      tc.stroke(bandPath);
      tc.restore();
      if (gl) {
        const grid = gridFor(tex, u, xa, ya, 7);
        if (!grid.n) continue;
        const pc = new Scrap3D(tex, grid, this.design.seed * 13 + i, { x: 0, y: 0, rot: ang });
        // it starts flat, just where it was
        const m = pc.crumple;
        const at: Pose = { x: cx + dx * m.cx + nx * m.cy, y: cy + dy * m.cx + ny * m.cy, rot: ang };
        pc.from = { ...at };
        pc.to = { ...at };
        pc.update();
        fresh.push(pc);
      } else {
        const side = i === 0 ? (nx >= 0 ? -1 : 1) : i === 2 ? (nx >= 0 ? 1 : -1) : dx >= 0 ? 1 : -1;
        const o = (ya + yb) / 2;
        const mid: Pt = [cx + nx * o, cy + ny * o];
        this.addScrap(tex, tex, mid, ang, side, mid[1], this.design.seed * 13 + i, i * 0.09, 0.75);
      }
    }
    if (gl) {
      // the new pieces and the scraps already torn off all go to the table
      const all = [...this.pieces, ...fresh];
      const spots = this.tableSpots(
        all.map((pc) => {
          const p = pc.pose();
          return { x: p.x, y: p.y, size: pc.crumple.size };
        }),
        this.design.seed + 404,
      );
      all.forEach((pc, i) => {
        const isNew = fresh.includes(pc);
        if (isNew) pc.foldDur = 0.42;
        pc.fly(spots[i], isNew ? 0.72 : 0.6, isNew ? 70 : 45, isNew ? 0.04 + fresh.indexOf(pc) * 0.07 : 0.02 * i);
      });
      this.pieces = all;
      this.layerDirty = true;
    } else {
      // flat sprites already lying on the gift slide off it too
      for (const sc of this.scraps) {
        if (sc.dur === 0.75) continue;
        const side = sc.x1 < this.Wu / 2 ? -1 : 1;
        const room = side > 0 ? (this.cw - this.ox) / u - this.Wu : this.ox / u;
        const w = sc.crumpled.width / u;
        Object.assign(sc, { flat: sc.crumpled, fw: sc.crumpled.width, fh: sc.crumpled.height, x0: sc.x1, y0: sc.y1, r0: sc.r1, x1: side > 0 ? this.Wu + Math.max(w * 0.5 + 6, Math.min(room - w * 0.5, w)) : -Math.max(w * 0.5 + 6, Math.min(room - w * 0.5, w)), t: 0, delay: 0.05, dur: 0.6 });
      }
    }
    // cut the middle out of the paper; the ragged edges stay
    const hole = { poly: blob, seed: this.design.seed };
    this.tears.push(hole);
    if (this.paper) this.applyTear(this.paper.getContext("2d")!, hole);
    this.cover(blob);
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
      this.active = { s, p, seed: Math.floor(Math.random() * 1e9), edge: m < 60 };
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
    if (this.stage) {
      // tears strip after strip until it's open
      this.stage.unwrap();
      return;
    }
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
    this.active = { s: next.s, p: next.s, seed: Math.floor(Math.random() * 1e9), edge: true };
    this.autoTween = { ...next, t: 0 };
    this.o.onSound?.("rustle", 0.4);
    this.animate();
  }

  // For the lab page: freeze the parcel in a given moment.
  debug(state: "pull" | "flap" | "torn" | "open") {
    this.debugging = true;
    this.dropStage();
    const W = this.Wu, H = this.Hu;
    if (state === "pull") {
      this.phase = "untying";
      this.slack = 0.55;
      this.tug = [8, 12];
    } else {
      this.phase = "tearing";
      if (state === "flap") this.active = { s: [W * 0.82, -8], p: [W * 0.05, H * 0.62], seed: 7, edge: true };
      const land = () => {
        for (const sc of this.scraps) sc.t = 1;
        for (const pc of this.pieces) pc.finish();
        this.layerDirty = true;
      };
      if (state === "torn" || state === "open") {
        for (const [s, p, seed] of [
          [[W * 0.85, -8], [W * 0.1, H * 0.9], 3],
          [[-8, H * 0.3], [W * 1.05, H * 0.62], 4],
        ] as [Pt, Pt, number][]) {
          this.active = { s, p, seed, edge: true };
          this.commitActive();
        }
        land();
      }
      if (state === "open") {
        this.clearAll();
        land();
        this.phase = "open";
        this.vinyl = 1;
      }
    }
    this.draw();
  }

  private dropPieces() {
    const gl = paperGL();
    for (const pc of this.pieces) gl?.free(pc.glTex);
    this.pieces = [];
    this.layerDirty = true;
  }

  rewrap() {
    this.dropStage();
    this.phase = this.design.tie === "none" ? "tearing" : "wrapped";
    this.slack = 0;
    this.tug = [0, 0];
    this.tears = [];
    this.scraps = [];
    this.dropPieces();
    this.active = null;
    this.vinyl = 0;
    this.openT = 0;
    this.grid.fill(1);
    this.paper = null;
    this.autoPlan = [];
    this.autoTween = null;
    this.o.onPhase?.(this.phase);
    this.draw();
    if (this.phase === "tearing") this.toStage();
  }

  // ------------------------------------------------------------ Ann's stage
  // Where the parcel sits, in CSS pixels inside the view: the stage draws the
  // gift over exactly this box.
  private placeBox() {
    const b = this.stageBox;
    if (!b || !this.cw) return;
    const k = 1 / this.dpr;
    Object.assign(b.style, { left: `${this.ox * k}px`, top: `${this.oy * k}px`, width: `${this.W * k}px`, height: `${this.H * k}px` });
  }

  // The paper as the stage wants it: print and stickers, flat (it does its own light).
  private stageArt() {
    const pat = this.buildPattern();
    const c = makeCanvas(pat.width, pat.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(pat, 0, 0);
    this.design.stickers.forEach((st) => this.drawSticker(ctx, st, 0, 0, false));
    return c;
  }

  private stageGift(): StageGift {
    const back = hexRgb(paperById(this.design.paper).back).map((v) => Math.round(v * 255)) as [number, number, number];
    return { size: [this.Wu, this.Hu], radius: 4 / this.Wu, art: this.stageArt(), under: this.buildUnder(), back, ribbon: null, salt: this.design.seed % 1e5 };
  }

  private toStage() {
    if (this.o.mode !== "open" || this.stage || this.stageFailed || this.debugging || this.destroyed || !this.cw) return;
    if (this.tears.length || this.active) return; // already tearing it here
    if (location.search.includes("nogl") || !hasWebGL2()) return void (this.stageFailed = true);
    const host = this.canvas.parentElement;
    if (!host) return;
    const box = document.createElement("div");
    box.className = "gift-box";
    const el = document.createElement("div");
    el.className = "gift-stage";
    host.append(box, el);
    this.stageBox = box;
    this.stageEl = el;
    this.placeBox();
    let stage: Stage | null = null;
    try {
      stage = createStage(el, box, {
        modeOf: () => "open",
        onState: (st) => this.onStage(st),
        onRip: (r) => {
          const now = performance.now();
          if (r.rate > 0.004 && now - this.ripAt > 120) {
            this.ripAt = now;
            this.o.onSound?.("tear", Math.min(0.7, 0.15 + r.rate * 25));
          }
        },
        onLet: (l) => {
          this.o.onSound?.("rustle", Math.min(1, 0.4 + l.size));
          if (!this.stageState?.open) this.o.onHint?.("keep going, tear it all off");
        },
        onFail: () => (this.stageFailed = true),
      });
    } catch (err) {
      console.error(err);
      stage = null;
    }
    if (!stage) {
      this.stageFailed = true;
      this.dropStage();
      return;
    }
    this.stage = stage;
    stage.replace(this.stageGift(), { slot: 0, key: "gift", label: "A wrapped gift. Tear the paper off." });
  }

  private onStage(st: StageState) {
    const was = this.stageState;
    this.stageState = st;
    if (st.ready && !was?.ready && this.stageEl) {
      this.stageEl.style.opacity = "1";
      this.canvas.style.opacity = "0";
    }
    if (st.open && !was?.open && this.phase !== "open") {
      this.phase = "open";
      this.o.onPhase?.("open");
    }
  }

  private dropStage() {
    this.stage?.destroy();
    this.stage = null;
    this.stageState = null;
    this.stageEl?.remove();
    this.stageBox?.remove();
    this.stageEl = this.stageBox = null;
    this.canvas.style.opacity = "";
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
        this.toStage();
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
    for (const sc of this.scraps) if (stepScrap(sc, dt)) more = true;
    this.scraps = this.scraps.filter((sc) => !(sc.leave && sc.life <= 0));
    for (const pc of this.pieces)
      if (pc.step(dt)) {
        more = true;
        this.layerDirty = true;
      }
    if (this.phase === "clearing") {
      this.clearT += dt;
      if (this.clearT > 0.6) {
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
