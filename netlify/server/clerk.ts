import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import catalogue from "../../src/data/catalogue.json" with { type: "json" };
import { OTTO } from "./otto.gen.ts";

// The clerk is Otto, a Silicon (si:otto, see silicons/otto). With a Claude API key (Netlify), the shop answers as
// him directly: his persona and shelves are packed into otto.gen.ts by scripts/otto-pack.mjs. Without one (local dev),
// it runs his own bin/otto-answer in ~/silicons/otto, the way si:zap answers its DMs. Where neither can answer,
// a plain word match over the shelf-talkers does the picking, so the counter is never closed.

type Entry = { id: string; aisle: string; title: string; creator: string; year?: number; note?: string; genre?: string };
const ITEMS = catalogue.items as Record<string, Entry>;
const SHELVES = catalogue.shelves as { title: string; blurb: string; items: string[] }[];
const shelfOf = (id: string) => SHELVES.find((s) => s.items.includes(id));
const AISLE_NAME: Record<string, string> = { books: "book", music: "record", films: "film" };

export type ClerkTurn = { role: "user" | "clerk"; text: string };
export type ClerkAnswer = { reply: string; picks: string[]; by: "otto" | "shelves" };

const ANSWER = process.env.OTTO_ANSWER || join(homedir(), "silicons/otto/bin/otto-answer");
const WAIT_MS = 45_000;

function askOtto(turns: ClerkTurn[]): Promise<ClerkAnswer | null> {
  if (!existsSync(ANSWER)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const child = spawn(ANSWER, [], { stdio: ["pipe", "pipe", "pipe"], timeout: WAIT_MS });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => (console.warn("[otto]", e.message), resolve(null)));
    child.on("close", (code) => {
      try {
        if (code !== 0) throw new Error(err.trim().split("\n").at(-1) || `exit ${code}`);
        const a = JSON.parse(out);
        if (typeof a?.reply !== "string" || !a.reply.trim()) throw new Error("an empty answer");
        const picks = Array.isArray(a.picks) ? a.picks.filter((id: unknown) => typeof id === "string" && ITEMS[id]) : [];
        resolve({ reply: a.reply.trim(), picks: [...new Set<string>(picks)].slice(0, 3), by: "otto" });
      } catch (e) {
        console.warn("[otto] no answer:", (e as Error).message);
        resolve(null);
      }
    });
    child.stdin.end(JSON.stringify({ turns }));
  });
}

const ANSWER_FORMAT = {
  type: "json_schema" as const,
  schema: {
    type: "object",
    properties: {
      reply: { type: "string", description: "What Otto says: plain text, two or three short sentences." },
      picks: { type: "array", description: "Ids from the shelves, best first, at most three. Empty while asking a question.", items: { type: "string" } },
    },
    required: ["reply", "picks"],
    additionalProperties: false,
  },
};

let client: Anthropic | null | undefined;
const claude = () => (client ??= process.env.ANTHROPIC_API_KEY ? new Anthropic({ timeout: 40_000, maxRetries: 1 }) : null);

// Otto answering through the Claude API: the same call as his bin/otto-answer.
async function askClaude(turns: ClerkTurn[]): Promise<ClerkAnswer | null> {
  const c = claude();
  if (!c) return null;
  const messages: { role: "user" | "assistant"; content: string }[] = [];
  for (const t of turns) {
    const role = t.role === "user" ? "user" : "assistant";
    const last = messages.at(-1);
    if (last?.role === role) last.content += `\n\n${t.text}`;
    else messages.push({ role, content: t.text });
  }
  try {
    const res = await c.beta.messages.create({
      model: process.env.OTTO_MODEL || "claude-opus-5-5",
      max_tokens: 4000,
      // stable across every shopper, so it's cached: who Otto is and what's on the shelves
      system: [{ type: "text", text: OTTO, cache_control: { type: "ephemeral", ttl: "1h" } }],
      messages,
      thinking: { type: "adaptive" },
      // a quick chat at the counter, not an essay
      output_config: { effort: "low", format: ANSWER_FORMAT },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") throw new Error(`stopped: ${res.stop_reason}`);
    const out = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
    const picks = (Array.isArray(out.picks) ? out.picks : []).filter((id: unknown) => typeof id === "string" && ITEMS[id]);
    if (typeof out.reply !== "string" || !out.reply.trim()) throw new Error("an empty answer");
    return { reply: out.reply.trim(), picks: [...new Set<string>(picks)].slice(0, 3), by: "otto" };
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) console.warn("[otto] Claude is rate limited, using the shelves");
    else if (err instanceof Anthropic.APIError) console.error(`[otto] Claude ${err.status}:`, err.message);
    else console.error("[otto]", (err as Error).message);
    return null;
  }
}

export const canAskClaude = () => !!claude();

// `claude: false` when the shop has used up what it allows Otto (see the route): then the shelves answer.
export async function askClerk(turns: ClerkTurn[], { claude: useClaude = true } = {}): Promise<ClerkAnswer> {
  if (canAskClaude()) return ((useClaude && (await askClaude(turns))) || null) ?? fromShelves(turns);
  return (await askOtto(turns)) ?? fromShelves(turns);
}

// Without Otto: score every item by the words they used, one of each kind where we can.
const STOP = new Set("a an and the of for to in on with who what is are my his her their they them he she it its i me we you your like likes loves love really very just some something gift friend about into from that this but or so only read reads watch listen book books record records film films dad mum mom sister brother wife husband partner kid kids old year years turning".split(" "));
// rough stems, so "reads" meets "read" and "films" meets "film", without "his" meeting "history"
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(ing|ed|s)$/, "");
const words = (t: string) =>
  t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);

function fromShelves(turns: ClerkTurn[]): ClerkAnswer {
  const asked = new Set(turns.filter((t) => t.role === "user").flatMap((t) => words(t.text)));
  const scored = Object.values(ITEMS)
    .map((i) => {
      const hay = new Set(words(`${i.title} ${i.creator} ${i.genre ?? ""} ${i.note ?? ""} ${shelfOf(i.id)?.title ?? ""} ${shelfOf(i.id)?.blurb ?? ""} ${AISLE_NAME[i.aisle]}`));
      return { i, n: [...asked].filter((w) => hay.has(w)).length };
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  if (!scored.length)
    return { reply: "Tell me a little more: what do they love, or what have they enjoyed lately? A book, a record, a film, a band, anything.", picks: [], by: "shelves" };
  const picks: string[] = [];
  for (const x of scored) if (picks.length < 3 && !picks.some((p) => ITEMS[p].aisle === x.i.aisle)) picks.push(x.i.id);
  for (const x of scored) if (picks.length < 3 && !picks.includes(x.i.id)) picks.push(x.i.id);
  return { reply: "Here are a few from our shelves that might suit them. Tell me more and I'll narrow it down.", picks, by: "shelves" };
}
