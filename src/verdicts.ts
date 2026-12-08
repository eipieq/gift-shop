import { Meh, Repeat, Target, ThumbsUp, type LucideIcon } from "lucide-react";
import type { Verdict } from "./types.ts";

// The answers a friend can give after the unwrap, in order.
export const ANSWERS: { pick: Verdict; label: string; Icon: LucideIcon }[] = [
  { pick: "nailed", label: "Nailed it", Icon: Target },
  { pick: "close", label: "Close", Icon: ThumbsUp },
  { pick: "miss", label: "Not quite", Icon: Meh },
  { pick: "have", label: "Already have it", Icon: Repeat },
];
export const answerFor = (pick: Verdict) => ANSWERS.find((a) => a.pick === pick)!;
