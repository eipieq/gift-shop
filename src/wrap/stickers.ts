// Stickers, drawn in code, with a white die-cut border and a little gloss.
// Placed stickers live in parcel space: x and y from 0 to 1, rotation in degrees.
import { makeCanvas } from "./rand.ts";

export type StickerId =
  | "star"
  | "heart"
  | "holly"
  | "snowflake"
  | "seal"
  | "stamp"
  | "label"
  | "candy"
  | "tree"
  | "bauble"
  | "gingerbread"
  | "notes";

export type PlacedSticker = { id: StickerId; x: number; y: number; r: number };

type Def = { id: StickerId; name: string; size: number; draw: (ctx: CanvasRenderingContext2D, s: number) => void };

const TAU = Math.PI * 2;

function star(ctx: CanvasRenderingContext2D, R: number, inner = 0.47) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? R * inner : R;
    const a = (k * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function gloss(ctx: CanvasRenderingContext2D, s: number) {
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 3, s / 3);
  g.addColorStop(0, "rgba(255,255,255,0.45)");
  g.addColorStop(0.45, "rgba(255,255,255,0.05)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = g;
  ctx.fillRect(-s, -s, s * 2, s * 2);
  ctx.globalCompositeOperation = "source-over";
}

function heartPath(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.34);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.02, -s * 0.42, -s * 0.48, -s * 0.12, -s * 0.38);
  ctx.bezierCurveTo(-s * 0.04, -s * 0.35, 0, -s * 0.28, 0, -s * 0.22);
  ctx.bezierCurveTo(0, -s * 0.28, s * 0.04, -s * 0.35, s * 0.12, -s * 0.38);
  ctx.bezierCurveTo(s * 0.42, -s * 0.48, s * 0.55, -s * 0.02, 0, s * 0.34);
  ctx.closePath();
}

export const STICKERS: Def[] = [
  {
    id: "star",
    name: "Gold star",
    size: 46,
    draw(ctx, s) {
      ctx.lineJoin = "round";
      star(ctx, s * 0.44);
      const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      g.addColorStop(0, "#fff0b0");
      g.addColorStop(0.5, "#f0c64e");
      g.addColorStop(1, "#b98622");
      ctx.fillStyle = g;
      ctx.strokeStyle = g;
      ctx.lineWidth = s * 0.08;
      ctx.fill();
      ctx.stroke();
      star(ctx, s * 0.2);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fill();
    },
  },
  {
    id: "heart",
    name: "Heart",
    size: 48,
    draw(ctx, s) {
      heartPath(ctx, s * 1.15);
      const g = ctx.createRadialGradient(-s * 0.12, -s * 0.14, s * 0.04, 0, 0, s * 0.5);
      g.addColorStop(0, "#ff6b7d");
      g.addColorStop(0.6, "#e02a45");
      g.addColorStop(1, "#a3172e");
      ctx.fillStyle = g;
      ctx.fill();
    },
  },
  {
    id: "holly",
    name: "Holly",
    size: 62,
    draw(ctx, s) {
      const leaf = (rot: number, color: string) => {
        ctx.save();
        ctx.rotate(rot);
        const L = s * 0.46, W = s * 0.15;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const sp = 4;
        for (let k = 1; k <= sp; k++) {
          const t = k / sp;
          ctx.quadraticCurveTo(((k - 0.5) / sp) * L, -Math.sin(Math.PI * (t - 0.12)) * W * 0.45, t * L, -Math.sin(Math.PI * t * 0.98) * W - W * 0.15);
        }
        for (let k = sp; k >= 1; k--) {
          const t = k / sp;
          ctx.quadraticCurveTo(((k - 0.5) / sp) * L, Math.sin(Math.PI * (t - 0.12)) * W * 0.45, ((k - 1) / sp) * L, k === 1 ? 0 : Math.sin(Math.PI * ((k - 1) / sp)) * W + W * 0.15);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "rgba(180,220,170,0.7)";
        ctx.lineWidth = s * 0.018;
        ctx.beginPath();
        ctx.moveTo(L * 0.05, 0);
        ctx.lineTo(L * 0.9, 0);
        ctx.stroke();
        ctx.restore();
      };
      leaf(-2.5, "#2a6b43");
      leaf(-0.6, "#21593a");
      for (const [x, y] of [[-0.02, 0.02], [0.1, 0.1], [-0.1, 0.12]]) {
        const g = ctx.createRadialGradient(x * s - s * 0.03, y * s - s * 0.03, 0, x * s, y * s, s * 0.08);
        g.addColorStop(0, "#ff6a6a");
        g.addColorStop(1, "#a3121d");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.075, 0, TAU);
        ctx.fill();
      }
    },
  },
  {
    id: "snowflake",
    name: "Snowflake",
    size: 50,
    draw(ctx, s) {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.46, 0, TAU);
      const g = ctx.createRadialGradient(-s * 0.15, -s * 0.15, 0, 0, 0, s * 0.5);
      g.addColorStop(0, "#d9eefc");
      g.addColorStop(1, "#7fb2da");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineCap = "round";
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 - Math.PI / 2;
        const c = Math.cos(a), si = Math.sin(a), R = s * 0.34;
        ctx.moveTo(0, 0);
        ctx.lineTo(c * R, si * R);
        for (const t of [0.5, 0.78]) {
          for (const side of [-1, 1]) {
            const ba = a + side * 0.7;
            ctx.moveTo(c * R * t, si * R * t);
            ctx.lineTo(c * R * t + Math.cos(ba) * R * 0.26, si * R * t + Math.sin(ba) * R * 0.26);
          }
        }
      }
      ctx.stroke();
    },
  },
  {
    id: "seal",
    name: "Wax seal",
    size: 56,
    draw(ctx, s) {
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU;
        const r = s * (0.45 + 0.025 * Math.sin(a * 7) + 0.015 * Math.sin(a * 13 + 1));
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(-s * 0.15, -s * 0.18, s * 0.05, 0, 0, s * 0.5);
      g.addColorStop(0, "#d23a3f");
      g.addColorStop(0.7, "#9e1620");
      g.addColorStop(1, "#6e0c14");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.31, 0, TAU);
      ctx.strokeStyle = "rgba(60,0,8,0.55)";
      ctx.lineWidth = s * 0.03;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.006, -s * 0.006, s * 0.31, Math.PI * 0.9, Math.PI * 1.6);
      ctx.strokeStyle = "rgba(255,160,160,0.45)";
      ctx.stroke();
      ctx.font = `bold ${s * 0.36}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,170,170,0.35)";
      ctx.fillText("A", -s * 0.012, s * 0.012);
      ctx.fillStyle = "rgba(70,0,10,0.75)";
      ctx.fillText("A", s * 0.008, s * 0.03);
    },
  },
  {
    id: "stamp",
    name: "Stamp",
    size: 64,
    draw(ctx, s) {
      const w = s * 0.74, h = s * 0.9, r = s * 0.035;
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = "#fbf7ee";
      ctx.fill();
      // perforations
      ctx.globalCompositeOperation = "destination-out";
      for (let x = -w / 2; x <= w / 2 + 0.1; x += r * 3) {
        for (const y of [-h / 2, h / 2]) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TAU);
          ctx.fill();
        }
      }
      for (let y = -h / 2; y <= h / 2 + 0.1; y += r * 3) {
        for (const x of [-w / 2, w / 2]) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      const iw = w * 0.8, ih = h * 0.72;
      ctx.fillStyle = "#1f4b3a";
      ctx.fillRect(-iw / 2, -h / 2 + w * 0.1, iw, ih);
      // a little tree under a star
      ctx.fillStyle = "#e9c76b";
      star(ctx, s * 0.06);
      ctx.save();
      ctx.translate(0, -h / 2 + w * 0.1 + ih * 0.2);
      star(ctx, s * 0.06);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#4f9a6a";
      for (let k = 0; k < 3; k++) {
        const top = -h / 2 + w * 0.1 + ih * (0.3 + k * 0.17), half = iw * (0.18 + k * 0.08);
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(half, top + ih * 0.24);
        ctx.lineTo(-half, top + ih * 0.24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#fbf7ee";
      ctx.font = `bold ${s * 0.1}px Arial, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("25", -iw / 2 + s * 0.03, -h / 2 + w * 0.1 + s * 0.03);
      ctx.fillStyle = "#1f4b3a";
      ctx.textAlign = "center";
      ctx.font = `bold ${s * 0.085}px Arial, sans-serif`;
      ctx.fillText("APOLLO POST", 0, h / 2 - s * 0.14);
    },
  },
  {
    id: "label",
    name: "Do not open",
    size: 96,
    draw(ctx, s) {
      const w = s * 0.96, h = s * 0.46, r = s * 0.08;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, r);
      ctx.fillStyle = "#fbf5e6";
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-w / 2 + s * 0.03, -h / 2 + s * 0.03, w - s * 0.06, h - s * 0.06, r * 0.7);
      ctx.strokeStyle = "#c22a33";
      ctx.lineWidth = s * 0.018;
      ctx.stroke();
      ctx.fillStyle = "#c22a33";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${s * 0.1}px Arial, sans-serif`;
      ctx.letterSpacing = `${s * 0.01}px`;
      ctx.fillText("DO NOT OPEN", 0, -h * 0.17);
      ctx.letterSpacing = "0px";
      ctx.fillStyle = "#1f4b3a";
      ctx.font = `${s * 0.128}px Caveat, "Comic Sans MS", cursive`;
      ctx.fillText("until Christmas", 0, h * 0.2, w * 0.84);
    },
  },
  {
    id: "candy",
    name: "Candy cane",
    size: 58,
    draw(ctx, s) {
      const path = new Path2D();
      path.moveTo(s * 0.12, s * 0.42);
      path.lineTo(s * 0.12, -s * 0.16);
      path.arc(-s * 0.04, -s * 0.16, s * 0.16, 0, Math.PI, true);
      ctx.lineCap = "round";
      ctx.lineWidth = s * 0.13;
      ctx.strokeStyle = "#fbf5ef";
      ctx.stroke(path);
      ctx.save();
      ctx.lineWidth = s * 0.13;
      ctx.strokeStyle = "#d6283a";
      ctx.setLineDash([s * 0.06, s * 0.07]);
      ctx.lineCap = "butt";
      ctx.stroke(path);
      ctx.restore();
    },
  },
  {
    id: "tree",
    name: "Tree",
    size: 58,
    draw(ctx, s) {
      ctx.fillStyle = "#7a4b28";
      ctx.fillRect(-s * 0.05, s * 0.26, s * 0.1, s * 0.13);
      const tiers = [
        [-0.3, 0.17],
        [-0.12, 0.25],
        [0.06, 0.33],
      ];
      tiers.forEach(([y, half], k) => {
        ctx.beginPath();
        ctx.moveTo(0, (y - 0.14) * s);
        ctx.quadraticCurveTo(half * s * 0.5, (y + 0.05) * s, half * s, (y + 0.22) * s);
        ctx.quadraticCurveTo(0, (y + 0.26) * s, -half * s, (y + 0.22) * s);
        ctx.quadraticCurveTo(-half * s * 0.5, (y + 0.05) * s, 0, (y - 0.14) * s);
        ctx.fillStyle = ["#2f8150", "#287247", "#21623d"][k];
        ctx.fill();
      });
      for (const [x, y, c] of [[-0.1, -0.02, "#e33b4b"], [0.12, 0.12, "#f2c94c"], [-0.15, 0.24, "#4aa3df"], [0.05, 0.27, "#e33b4b"]] as const) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.033, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(0, -s * 0.44);
      ctx.fillStyle = "#f2c94c";
      star(ctx, s * 0.085);
      ctx.fill();
      ctx.restore();
    },
  },
  {
    id: "bauble",
    name: "Bauble",
    size: 50,
    draw(ctx, s) {
      ctx.fillStyle = "#c9a24a";
      ctx.fillRect(-s * 0.08, -s * 0.44, s * 0.16, s * 0.1);
      ctx.strokeStyle = "#c9a24a";
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.arc(0, -s * 0.47, s * 0.05, Math.PI, 0);
      ctx.stroke();
      const g = ctx.createRadialGradient(-s * 0.13, -s * 0.12, s * 0.02, 0, 0.02 * s, s * 0.4);
      g.addColorStop(0, "#7fd0ff");
      g.addColorStop(0.45, "#1f6fb2");
      g.addColorStop(1, "#0c2f5c");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, s * 0.04, s * 0.38, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,230,160,0.85)";
      ctx.lineWidth = s * 0.035;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.04, s * 0.38, s * 0.1, 0, 0, Math.PI);
      ctx.stroke();
    },
  },
  {
    id: "gingerbread",
    name: "Gingerbread",
    size: 58,
    draw(ctx, s) {
      const body = new Path2D();
      body.arc(0, -s * 0.26, s * 0.15, 0, TAU);
      body.roundRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.32, s * 0.08);
      const limb = (x0: number, y0: number, x1: number, y1: number) => {
        const p = new Path2D();
        p.moveTo(x0 * s, y0 * s);
        p.lineTo(x1 * s, y1 * s);
        return p;
      };
      ctx.fillStyle = "#b8743d";
      ctx.fill(body);
      ctx.lineCap = "round";
      ctx.lineWidth = s * 0.13;
      ctx.strokeStyle = "#b8743d";
      for (const p of [limb(-0.1, -0.08, -0.3, 0.02), limb(0.1, -0.08, 0.3, -0.04), limb(-0.07, 0.14, -0.15, 0.38), limb(0.07, 0.14, 0.16, 0.38)]) ctx.stroke(p);
      ctx.strokeStyle = "#fffaf2";
      ctx.lineWidth = s * 0.025;
      ctx.setLineDash([s * 0.035, s * 0.025]);
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, -s * 0.02);
      ctx.lineTo(-s * 0.26, s * 0.03);
      ctx.moveTo(s * 0.32, -s * 0.07);
      ctx.lineTo(s * 0.26, -s * 0.01);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fffaf2";
      for (const [x, y] of [[-0.05, -0.29], [0.05, -0.29], [0, 0.0], [0, 0.08]]) {
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.022, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = "#fffaf2";
      ctx.lineWidth = s * 0.02;
      ctx.beginPath();
      ctx.arc(0, -s * 0.25, s * 0.06, 0.3, Math.PI - 0.3);
      ctx.stroke();
    },
  },
  {
    id: "notes",
    name: "Music notes",
    size: 52,
    draw(ctx, s) {
      ctx.fillStyle = "#1d1b2a";
      ctx.strokeStyle = "#1d1b2a";
      for (const x of [-0.18, 0.18]) {
        ctx.save();
        ctx.translate(x * s, s * 0.24 - (x > 0 ? s * 0.06 : 0));
        ctx.rotate(-0.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.12, s * 0.085, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, s * 0.22);
      ctx.lineTo(-s * 0.08, -s * 0.3);
      ctx.moveTo(s * 0.28, s * 0.16);
      ctx.lineTo(s * 0.28, -s * 0.36);
      ctx.stroke();
      ctx.lineWidth = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, -s * 0.28);
      ctx.lineTo(s * 0.3, -s * 0.36);
      ctx.stroke();
    },
  },
];

export const stickerById = (id: string) => STICKERS.find((s) => s.id === id) ?? STICKERS[0];

// Sticker art with its die-cut border, cached per size.
const art = new Map<string, HTMLCanvasElement>();
export function stickerCanvas(id: StickerId, px: number): HTMLCanvasElement {
  const key = `${id}@${Math.round(px)}`;
  const hit = art.get(key);
  if (hit) return hit;
  const def = stickerById(id);
  const border = Math.max(1.5, px * 0.06);
  const pad = Math.ceil(border * 2 + 2);
  const size = Math.ceil(px * 1.12) + pad * 2;
  const raw = makeCanvas(size, size);
  const rc = raw.getContext("2d")!;
  rc.translate(size / 2, size / 2);
  def.draw(rc, px);
  const out = makeCanvas(size, size);
  const oc = out.getContext("2d")!;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    oc.drawImage(raw, Math.cos(a) * border, Math.sin(a) * border);
  }
  oc.globalCompositeOperation = "source-in";
  oc.fillStyle = "#fffdf9";
  oc.fillRect(0, 0, size, size);
  oc.globalCompositeOperation = "source-over";
  oc.drawImage(raw, 0, 0);
  oc.save();
  oc.translate(size / 2, size / 2);
  gloss(oc, px);
  oc.restore();
  art.set(key, out);
  return out;
}
