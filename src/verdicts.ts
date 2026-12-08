import { Meh, Repeat, Target, ThumbsUp, type LucideIcon } from "lucide-react";
import type { Verdict } from "./types.ts";

// Crayon drawings found on Cosmos, one behind each answer. Credit stays with each piece.
export type AnswerArt = { src: string; video?: string; by: string; page?: string; focus?: string };

// The answers a friend can give after the unwrap, in order.
export const ANSWERS: { pick: Verdict; label: string; Icon: LucideIcon; art: AnswerArt }[] = [
  // Pastel crayon hearts with smiles, uploaded to Cosmos by ntquin
  { pick: "nailed", label: "Nailed it", Icon: Target, art: { src: "https://cdn.cosmos.so/01a0b651-391f-78f7-b14e-d14146b148b8", by: "ntquin" } },
  // A pink crayon smile, uploaded to Cosmos by Cocoon Vietnam
  { pick: "close", label: "Close", Icon: ThumbsUp, art: { src: "https://cdn.cosmos.so/4347c777-408f-40a1-b80e-557ed66b49ff", by: "Cocoon Vietnam" } },
  // Red crayon faces with flat mouths, uploaded to Cosmos by 룩스 LUX (the card shows the top one)
  { pick: "miss", label: "Not quite", Icon: Meh, art: { src: "https://cdn.cosmos.so/70a7e2bb-e3e4-4aac-9730-5f1ee1406af5", by: "룩스 LUX", focus: "center 18%" } },
  // Two crayon faces, a short loop: illustration by Toru Fukuda (cosmos.so/e/1905640461)
  {
    pick: "have",
    label: "Already have it",
    Icon: Repeat,
    art: {
      src: "https://cdn.cosmos.so/9163d256-09e8-474a-bc05-d8125a6441c5.jpg",
      video: "https://cdn.cosmos.so/86e47c41-cec6-4949-9220-c4caf46a3ee5.mp4",
      by: "Toru Fukuda",
      page: "https://www.cosmos.so/e/1905640461",
    },
  },
];
export const answerFor = (pick: Verdict) => ANSWERS.find((a) => a.pick === pick)!;
