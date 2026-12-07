// Wrapping papers, drawn in code so they stay crisp at any size.
// Sizes are in design units `u` (device pixels per unit), tuned for a parcel
// about 460 units tall, so the motifs sit at real wrapping-paper scale.
import { type Rand, valueNoise, range } from "./rand.ts";

export type PaperId =
  | "apollo"
  | "red-gingham"
  | "green-gingham"
  | "tartan"
  | "candy"
  | "stars"
  | "kraft-snow"
  | "kraft"
  | "holly"
  | "sheet-music"
  | "polka"
  | "gold";

export type PaperDef = {
  id: PaperId;
  name: string;
  back: string; // the plain side, seen when the paper tears or curls
  edge: string; // torn-edge fibre colour
  finish: "matte" | "kraft" | "foil";
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, u: number, r: Rand) => void;
};

const TAU = Math.PI * 2;

function base(ctx: CanvasRenderingContext2D, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

// Fine speckle, so flat colour reads as printed paper.
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, u: number, r: Rand, alpha = 0.05) {
  const n = Math.min(60000, Math.floor((w * h) / (u * u * 26)));
  const s = Math.max(1, u * 0.7);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * 1.4})`;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
}

// Kraft fibres and mottling.
function fibres(ctx: CanvasRenderingContext2D, w: number, h: number, u: number, r: Rand, tone = 1) {
  const noise = valueNoise(Math.floor(r() * 1e9));
  const step = Math.max(2, Math.round(6 * u));
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const v = noise(x / (60 * u), y / (60 * u)) * 0.5 + noise(x / (18 * u), y / (18 * u)) * 0.3;
      ctx.fillStyle = v > 0 ? `rgba(255,236,205,${v * 0.16 * tone})` : `rgba(70,40,15,${-v * 0.16 * tone})`;
      ctx.fillRect(x, y, step, step);
    }
  }
  const n = Math.min(14000, Math.floor((w * h) / (u * u * 140)));
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = r() * TAU, l = range(r, 3, 11) * u;
    const dark = r() < 0.6;
    ctx.strokeStyle = dark ? `rgba(80,48,20,${range(r, 0.08, 0.22) * tone})` : `rgba(255,240,215,${range(r, 0.1, 0.25) * tone})`;
    ctx.lineWidth = range(r, 0.3, 0.8) * u;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

// Half-drop grid of motif positions with a little jitter, covering the canvas.
function scatter(w: number, h: number, cw: number, ch: number, r: Rand, jitter = 0.25) {
  const out: { x: number; y: number; i: number }[] = [];
  let i = 0;
  for (let row = -1; row * ch < h + ch; row++) {
    for (let col = -1; col * cw < w + cw; col++) {
      const x = col * cw + (row % 2 ? cw / 2 : 0) + (r() - 0.5) * cw * jitter;
      const y = row * ch + (r() - 0.5) * ch * jitter;
      out.push({ x, y, i: i++ });
    }
  }
  return out;
}

function gingham(color: string, paper = "#fbf8f2") {
  return (ctx: CanvasRenderingContext2D, w: number, h: number, u: number, r: Rand) => {
    base(ctx, w, h, paper);
    const period = 24 * u, band = 12 * u;
    ctx.fillStyle = color;
    for (let x = -band / 2; x < w; x += period) ctx.fillRect(x, 0, band, h);
    for (let y = -band / 2; y < h; y += period) ctx.fillRect(0, y, w, band);
    // printed weave: fine diagonal lines
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 0.7 * u;
    ctx.beginPath();
    for (let d = -h; d < w; d += 2.6 * u) {
      ctx.moveTo(d, 0);
      ctx.lineTo(d + h, h);
    }
    ctx.stroke();
    grain(ctx, w, h, u, r, 0.035);
  };
}

function star5(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, rot: number, inner = 0.45) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 ? R * inner : R;
    const a = rot + (k * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}

function holly(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, r: Rand) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const leaf = (ang: number, len: number, shade: string) => {
    ctx.save();
    ctx.rotate(ang);
    const half = len / 2, wid = len * 0.24, spikes = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let k = 1; k <= spikes; k++) {
      const t = k / (spikes + 0.4);
      const tx = t * len, ty = -Math.sin(Math.PI * t) * wid;
      const mx = (k - 0.5) / (spikes + 0.4) * len, my = -Math.sin(Math.PI * ((k - 0.5) / (spikes + 0.4))) * wid * 0.55;
      ctx.quadraticCurveTo(mx, my, tx, ty - wid * 0.22);
    }
    ctx.lineTo(len, 0);
    for (let k = spikes; k >= 1; k--) {
      const t = k / (spikes + 0.4);
      const tx = t * len, ty = Math.sin(Math.PI * t) * wid;
      const mx = (k + 0.5) / (spikes + 0.4) * len, my = Math.sin(Math.PI * ((k + 0.5) / (spikes + 0.4))) * wid * 0.55;
      ctx.quadraticCurveTo(Math.min(mx, len), my, tx, ty + wid * 0.22);
    }
    ctx.quadraticCurveTo(len * 0.05, wid * 0.3, 0, 0);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = "rgba(10,40,22,0.55)";
    ctx.lineWidth = s * 0.035;
    ctx.stroke();
    ctx.strokeStyle = "rgba(170,210,160,0.55)";
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.moveTo(len * 0.04, 0);
    ctx.quadraticCurveTo(half, -wid * 0.12, len * 0.92, 0);
    ctx.stroke();
    ctx.restore();
  };
  leaf(-0.35, s, "#24603c");
  leaf(Math.PI + 0.55, s * 0.92, "#2f7448");
  if (r() < 0.6) leaf(1.9, s * 0.8, "#1d5233");
  for (const [bx, by] of [
    [0.02, -0.12],
    [-0.1, 0.07],
    [0.12, 0.08],
  ]) {
    const cx = bx * s, cy = by * s, br = s * 0.11;
    const g = ctx.createRadialGradient(cx - br * 0.35, cy - br * 0.35, br * 0.1, cx, cy, br);
    g.addColorStop(0, "#f2616a");
    g.addColorStop(0.55, "#c9232f");
    g.addColorStop(1, "#8e1720");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, br, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.arc(cx - br * 0.35, cy - br * 0.38, br * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function snowflake(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = "round";
  ctx.lineWidth = R * 0.13;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(0, 0);
    ctx.lineTo(c * R, s * R);
    for (const t of [0.45, 0.72]) {
      const bx = c * R * t, by = s * R * t, bl = R * (t === 0.45 ? 0.32 : 0.22);
      for (const side of [-1, 1]) {
        const ba = a + side * 0.75;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, R: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - R);
  ctx.quadraticCurveTo(x, y, x + R, y);
  ctx.quadraticCurveTo(x, y, x, y + R);
  ctx.quadraticCurveTo(x, y, x - R, y);
  ctx.quadraticCurveTo(x, y, x, y - R);
  ctx.fill();
}

export const PAPERS: PaperDef[] = [
  {
    id: "apollo",
    name: "APOLLO house paper",
    back: "#fbf6f1",
    edge: "#fffaf5",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#fbefe9");
      grain(ctx, w, h, u, r, 0.03);
      const font = `${15 * u}px "Tilt Neon", Arial, sans-serif`;
      for (const p of scatter(w, h, 104 * u, 56 * u, r, 0)) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-0.21);
        if (p.i % 2 === 0) {
          ctx.font = font;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#f0306f";
          ctx.letterSpacing = `${2 * u}px`;
          ctx.fillText("APOLLO", 0, 0);
        } else {
          ctx.fillStyle = "#17b9cc";
          sparkle(ctx, 0, 0, 7 * u);
          ctx.fillStyle = "#f0306f";
          ctx.beginPath();
          ctx.arc(14 * u, 9 * u, 1.6 * u, 0, TAU);
          ctx.arc(-15 * u, -8 * u, 1.3 * u, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    },
  },
  { id: "red-gingham", name: "Red gingham", back: "#fbf8f2", edge: "#fffdf8", finish: "matte", draw: gingham("rgba(205,38,52,0.52)") },
  { id: "green-gingham", name: "Green gingham", back: "#fbf8f2", edge: "#fffdf8", finish: "matte", draw: gingham("rgba(46,128,74,0.50)") },
  {
    id: "tartan",
    name: "Holiday tartan",
    back: "#f6f1e8",
    edge: "#fbf7ef",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#b41f2d");
      const sett: [string, number][] = [
        ["#16264a", 14], ["#b41f2d", 4], ["#16264a", 3], ["#b41f2d", 4], ["#1b5636", 16],
        ["#e7c35a", 1.6], ["#1b5636", 16], ["#b41f2d", 4], ["#f1ede4", 1.3], ["#b41f2d", 22], ["#0d0d12", 2],
      ];
      const S = sett.reduce((a, [, s]) => a + s, 0) * u;
      for (const dir of [0, 1]) {
        let p = 0;
        for (let k = 0; p < (dir ? h : w) + S; k++) {
          const [c, s] = sett[k % sett.length];
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = c;
          if (dir) ctx.fillRect(0, p, w, s * u);
          else ctx.fillRect(p, 0, s * u, h);
          p += s * u;
        }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = 0.8 * u;
      ctx.beginPath();
      for (let d = -h; d < w; d += 2.2 * u) {
        ctx.moveTo(d, 0);
        ctx.lineTo(d + h, h);
      }
      ctx.stroke();
      grain(ctx, w, h, u, r, 0.04);
    },
  },
  {
    id: "candy",
    name: "Candy stripe",
    back: "#fbf6ef",
    edge: "#fffaf4",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#fbf6ef");
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 4);
      const D = Math.hypot(w, h);
      for (let x = -D; x < D; x += 26 * u) {
        ctx.fillStyle = "#d42a3b";
        ctx.fillRect(x, -D, 13 * u, D * 2);
        ctx.fillStyle = "rgba(212,42,59,0.28)";
        ctx.fillRect(x + 17.5 * u, -D, 2.2 * u, D * 2);
      }
      ctx.restore();
      grain(ctx, w, h, u, r, 0.03);
    },
  },
  {
    id: "stars",
    name: "Gold stars",
    back: "#f3efe6",
    edge: "#f8f4ec",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#16324f");
      grain(ctx, w, h, u, r, 0.05);
      for (const p of scatter(w, h, 40 * u, 40 * u, r, 0.7)) {
        const R = range(r, 5, 9.5) * u;
        const g = ctx.createLinearGradient(p.x - R, p.y - R, p.x + R, p.y + R);
        g.addColorStop(0, "#fff3c4");
        g.addColorStop(0.45, "#e8c463");
        g.addColorStop(1, "#a97b25");
        ctx.fillStyle = g;
        star5(ctx, p.x, p.y, R, r() * TAU);
        ctx.fill();
        ctx.fillStyle = "#e3bd5d";
        ctx.beginPath();
        ctx.arc(p.x + range(r, 12, 18) * u, p.y + range(r, -14, 14) * u, 1.3 * u, 0, TAU);
        ctx.fill();
      }
    },
  },
  {
    id: "kraft-snow",
    name: "Kraft snowflakes",
    back: "#d9c1a0",
    edge: "#e9d9c2",
    finish: "kraft",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#b88755");
      fibres(ctx, w, h, u, r);
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (const p of scatter(w, h, 50 * u, 44 * u, r, 0.45)) {
        if (p.i % 3 === 2) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.7 * u, 0, TAU);
          ctx.fill();
        } else snowflake(ctx, p.x, p.y, range(r, 7, 11) * u, r() * TAU);
      }
    },
  },
  {
    id: "kraft",
    name: "Brown paper",
    back: "#d9c1a0",
    edge: "#e9d9c2",
    finish: "kraft",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#b4834f");
      fibres(ctx, w, h, u, r, 1.2);
    },
  },
  {
    id: "holly",
    name: "Holly",
    back: "#fbf7ee",
    edge: "#fffdf7",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#f8f2e4");
      grain(ctx, w, h, u, r, 0.035);
      for (const p of scatter(w, h, 66 * u, 58 * u, r, 0.35)) holly(ctx, p.x, p.y, range(r, 24, 30) * u, r() * TAU, r);
    },
  },
  {
    id: "sheet-music",
    name: "Sheet music",
    back: "#f6efdf",
    edge: "#fbf6ea",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#f3e9d3");
      const noise = valueNoise(Math.floor(r() * 1e9));
      const step = Math.max(2, Math.round(8 * u));
      for (let y = 0; y < h; y += step)
        for (let x = 0; x < w; x += step) {
          const v = noise(x / (90 * u), y / (90 * u));
          if (v > 0.2) {
            ctx.fillStyle = `rgba(170,120,60,${(v - 0.2) * 0.12})`;
            ctx.fillRect(x, y, step, step);
          }
        }
      grain(ctx, w, h, u, r, 0.03);
      const ink = "#3a3027";
      const gap = 3.6 * u;
      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;
      for (let top = 14 * u; top < h; top += 42 * u) {
        ctx.lineWidth = 0.55 * u;
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          ctx.moveTo(0, top + k * gap);
          ctx.lineTo(w, top + k * gap);
        }
        ctx.stroke();
        let x = range(r, -20, 10) * u;
        while (x < w) {
          const barLen = range(r, 70, 110) * u;
          ctx.lineWidth = 0.7 * u;
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, top + 4 * gap);
          ctx.stroke();
          const notes = 3 + Math.floor(r() * 4);
          let prev: { x: number; y: number; up: boolean } | null = null;
          for (let k = 0; k < notes; k++) {
            const nx = x + ((k + 0.7) / (notes + 0.4)) * barLen;
            const pos = Math.floor(range(r, -2, 10));
            const ny = top + 4 * gap - (pos * gap) / 2;
            const up = pos < 4;
            ctx.save();
            ctx.translate(nx, ny);
            ctx.rotate(-0.35);
            ctx.beginPath();
            ctx.ellipse(0, 0, 2.3 * u, 1.65 * u, 0, 0, TAU);
            if (r() < 0.2) {
              ctx.lineWidth = 0.6 * u;
              ctx.stroke();
            } else ctx.fill();
            ctx.restore();
            const sx = up ? nx + 2.05 * u : nx - 2.05 * u;
            const sy = up ? ny - 12 * u : ny + 12 * u;
            ctx.lineWidth = 0.6 * u;
            ctx.beginPath();
            ctx.moveTo(sx, ny);
            ctx.lineTo(sx, sy);
            ctx.stroke();
            if (prev && prev.up === up && r() < 0.55) {
              ctx.lineWidth = 1.5 * u;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(sx, sy);
              ctx.stroke();
              prev = null;
            } else prev = { x: sx, y: sy, up };
            if (pos < 0 || pos > 8) {
              ctx.lineWidth = 0.55 * u;
              ctx.beginPath();
              ctx.moveTo(nx - 3.5 * u, ny);
              ctx.lineTo(nx + 3.5 * u, ny);
              ctx.stroke();
            }
          }
          x += barLen;
        }
      }
    },
  },
  {
    id: "polka",
    name: "Polka dots",
    back: "#fbf5ee",
    edge: "#fffaf4",
    finish: "matte",
    draw(ctx, w, h, u, r) {
      base(ctx, w, h, "#c3202e");
      grain(ctx, w, h, u, r, 0.04);
      for (const p of scatter(w, h, 22 * u, 22 * u, r, 0.05)) {
        ctx.fillStyle = r() < 0.15 ? "#f3e7d8" : "#fbf6ee";
        ctx.beginPath();
        ctx.arc(p.x, p.y, range(r, 4.2, 4.8) * u, 0, TAU);
        ctx.fill();
      }
    },
  },
  {
    id: "gold",
    name: "Gold foil",
    back: "#f4efe3",
    edge: "#faf6ec",
    finish: "foil",
    draw(ctx, w, h, u, r) {
      const noise = valueNoise(Math.floor(r() * 1e9));
      const step = Math.max(2, Math.round(3 * u));
      for (let y = 0; y < h; y += step)
        for (let x = 0; x < w; x += step) {
          const v = noise(x / (140 * u), y / (140 * u)) * 0.7 + noise(x / (30 * u), y / (30 * u)) * 0.3;
          const t = (v + 1) / 2;
          const R = Math.round(176 + 70 * t), G = Math.round(132 + 84 * t), B = Math.round(52 + 70 * t);
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.fillRect(x, y, step, step);
        }
      ctx.fillStyle = "rgba(255,248,214,0.35)";
      for (const p of scatter(w, h, 9 * u, 9 * u, r, 0)) ctx.fillRect(p.x, p.y, 1.1 * u, 1.1 * u);
    },
  },
];

export const paperById = (id: string) => PAPERS.find((p) => p.id === id) ?? PAPERS[0];
