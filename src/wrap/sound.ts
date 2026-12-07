// Small paper and ribbon sounds, made with Web Audio (no files to load).
import type { Sound } from "./parcel.ts";

let ac: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem("apollo:muted") === "1";
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem("apollo:muted", m ? "1" : "0");
  } catch {
    /* private mode */
  }
}

function ctx() {
  if (muted) return null;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") void ac.resume();
    return ac;
  } catch {
    return null;
  }
}

function noise(a: AudioContext, seconds: number) {
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  return src;
}

// Paper tearing: a burst of crackly filtered noise.
function tear(a: AudioContext, k: number) {
  const dur = 0.28 + 0.3 * k;
  const src = noise(a, dur);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400;
  bp.Q.value = 0.7;
  const hp = a.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 900;
  const g = a.createGain();
  const t = a.currentTime;
  g.gain.setValueAtTime(0, t);
  // crackle: lots of tiny random steps in volume
  for (let s = 0; s < dur; s += 0.012) g.gain.setValueAtTime((0.15 + Math.random() * 0.5) * (1 - s / dur) * 0.5, t + s);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(bp).connect(hp).connect(g).connect(a.destination);
  src.start();
}

function swish(a: AudioContext, k: number, from = 600, to = 2600, dur = 0.5) {
  const src = noise(a, dur);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  const t = a.currentTime;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.18 * k, t + dur * 0.3);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(bp).connect(g).connect(a.destination);
  src.start();
}

function pop(a: AudioContext, k: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  const t = a.currentTime;
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(180, t + 0.08);
  g.gain.setValueAtTime(0.12 * k, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(t + 0.12);
}

export function play(s: Sound, k = 1) {
  const a = ctx();
  if (!a) return;
  if (s === "tear") tear(a, k);
  else if (s === "swish") swish(a, k, 500, 2200, 0.6);
  else if (s === "untie") swish(a, k * 0.6, 1800, 900, 0.25);
  else if (s === "rustle") swish(a, k * 0.7, 3000, 1400, 0.35);
  else if (s === "pop") pop(a, k);
}
