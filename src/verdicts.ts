import type { Verdict } from "./types.ts";

// The answers a friend can give after the unwrap, in order.
export const ANSWERS: { pick: Verdict; label: string; emoji: string }[] = [
  { pick: "nailed", label: "Nailed it", emoji: "🎯" },
  { pick: "close", label: "Close", emoji: "👌" },
  { pick: "miss", label: "Not quite", emoji: "🙈" },
  { pick: "have", label: "Already have it", emoji: "🔁" },
];
export const answerFor = (pick: Verdict) => ANSWERS.find((a) => a.pick === pick)!;
