// What's under the paper: a book, a record in its sleeve, or a film in its case.
import type { Medium } from "./parcel.ts";

const TAU = Math.PI * 2;

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const ir = img.naturalWidth / img.naturalHeight, r = w / h;
  let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (ir > r) {
    sw = sh * r;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / r;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

// Without a picture: a cloth binding with the title stamped in gold.
function plain(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, title: string, creator: string, color = "#7d3b2c") {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = u * 0.6;
  ctx.beginPath();
  for (let y = 0; y < H; y += 2.2 * u) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(233,200,130,0.7)";
  ctx.lineWidth = 1.2 * u;
  ctx.strokeRect(W * 0.08, H * 0.06, W * 0.84, H * 0.88);
  ctx.fillStyle = "#f0d394";
  ctx.textAlign = "center";
  ctx.font = `${Math.min(34 * u, W / 7)}px Georgia, serif`;
  const lines = wrapText(ctx, title.toUpperCase(), W * 0.72);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.36 + i * Math.min(40 * u, W / 6)));
  ctx.font = `${Math.min(18 * u, W / 14)}px Georgia, serif`;
  ctx.fillText(creator, W / 2, H * 0.8);
}

export function drawUnder(
  ctx: CanvasRenderingContext2D,
  medium: Medium,
  img: HTMLImageElement | null,
  W: number,
  H: number,
  u: number,
  title: string,
  creator: string,
) {
  ctx.save();
  const r = medium === "films" ? 5 * u : 2.5 * u;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, r);
  ctx.clip();

  if (medium === "films") {
    // the case: black plastic, the poster under a clear sleeve
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#26272b");
    g.addColorStop(1, "#0d0d10");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const inset = 9 * u;
    const top = 11 * u;
    if (img) cover(ctx, img, inset, top, W - inset * 2, H - top - inset);
    else plain(ctx, W, H, u, title, creator, "#1d2430");
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5 * u;
    ctx.strokeRect(inset, top, W - inset * 2, H - top - inset);
    // hinge ridges on the left edge
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(2.5 * u, 0, 1.2 * u, H);
    const sheen = ctx.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, "rgba(255,255,255,0.0)");
    sheen.addColorStop(0.32, "rgba(255,255,255,0.0)");
    sheen.addColorStop(0.42, "rgba(255,255,255,0.16)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.03)");
    sheen.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
  } else {
    if (img) cover(ctx, img, 0, 0, W, H);
    else plain(ctx, W, H, u, title, creator, medium === "music" ? "#22313f" : "#7d3b2c");
    if (medium === "books") {
      // the hinge of the cover, near the spine
      const x = W * 0.055;
      const g = ctx.createLinearGradient(x - 4 * u, 0, x + 6 * u, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.45, "rgba(0,0,0,0.18)");
      g.addColorStop(0.6, "rgba(255,255,255,0.14)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 4 * u, 0, 10 * u, H);
    } else {
      // a sleeve: a soft worn edge and a hint of the record's ring inside
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, W * 0.44, 0, TAU);
      ctx.stroke();
    }
    const sheen = ctx.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, "rgba(255,255,255,0.10)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.10)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

// The record itself, for sliding out of the sleeve once it's open.
export function drawVinyl(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, img: HTMLImageElement | null, spin: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = "#0e0e10";
  ctx.fill();
  ctx.lineWidth = Math.max(0.5, R * 0.004);
  for (let k = 0.38; k < 0.97; k += 0.012) {
    ctx.strokeStyle = `rgba(255,255,255,${0.025 + 0.02 * Math.sin(k * 90)})`;
    ctx.beginPath();
    ctx.arc(0, 0, R * k, 0, TAU);
    ctx.stroke();
  }
  ctx.rotate(spin);
  for (const a of [-0.9, 2.25]) {
    const g = ctx.createConicGradient ? ctx.createConicGradient(a, 0, 0) : null;
    if (g) {
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.04, "rgba(255,255,255,0.13)");
      g.addColorStop(0.09, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.97, 0, TAU);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.33, 0, TAU);
  ctx.clip();
  if (img) cover(ctx, img, -R * 0.33, -R * 0.33, R * 0.66, R * 0.66);
  else {
    ctx.fillStyle = "#c8352f";
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.025, 0, TAU);
  ctx.fillStyle = "#e9e5dc";
  ctx.fill();
}
