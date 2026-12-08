import { useEffect, useId, useRef, useState } from "react";
import { Callout } from "@radix-ui/themes";
import { ArrowUp } from "lucide-react";
import { CoverLink } from "./Shelf.tsx";
import { ITEMS } from "../catalogue.ts";
import { askClerk, type ClerkTurn } from "../api.ts";

export type ClerkVariant = "dock" | "floating" | "editorial";

const STARTERS = ["She loves sad Italian films", "My dad, who only reads history", "Turning 30 and into jazz"];

// Otto, the clerk on the shop front: describe who it's for, get picks from our shelves.
// Drawing found on Cosmos, uploaded by Woodley Jetson (cdn.cosmos.so/f8ad992b-58d1-42ee-b862-4daf0812b0a8).
export default function Clerk({ variant = "dock" }: { variant?: ClerkVariant }) {
  const describe = useId();
  const [turns, setTurns] = useState<(ClerkTurn & { picks?: string[] })[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const talking = turns.length > 0;

  useEffect(() => {
    if (talking) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy, talking]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...turns, { role: "user" as const, text: t }];
    setTurns(next);
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const a = await askClerk(next.map(({ role, text }) => ({ role, text })));
      setTurns([...next, { role: "clerk", text: a.reply, picks: a.picks }]);
    } catch (e) {
      setError((e as Error).message);
      setTurns(turns);
      setDraft(t);
    } finally {
      setBusy(false);
    }
  }

  const cls = [
    "otto",
    variant !== "dock" && `otto--${variant}`,
    talking && "otto--talking",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={cls} aria-label="Ask Otto, the shop clerk">
      <div className="otto__top">
        <div className="otto__badge">
          <span className="otto__name">Ask Otto</span>
        </div>
        {talking && (
          <button
            type="button"
            className="otto__reset"
            onClick={() => {
              setTurns([]);
              setError("");
            }}
          >
            Start over
          </button>
        )}
      </div>

      <div className="otto__art" aria-hidden="true">
        <img src="/clerk/otto.jpg" alt="" />
      </div>

      <div className="otto__spacer" />

      <div className="otto__dock">
        {talking ? (
          <div className="otto__thread" aria-live="polite">
            {turns.map((t, i) => (
              <div key={i} className={`otto__turn ${t.role === "user" ? "otto__turn--user" : ""}`}>
                <span className="otto__speaker">{t.role === "user" ? "You" : "Otto"}</span>
                <p className="otto__bubble">{t.text}</p>
                {t.picks && t.picks.length > 0 && (
                  <div className="otto__picks">
                    {t.picks.map((id) => ITEMS[id] && <CoverLink key={id} item={ITEMS[id]} />)}
                  </div>
                )}
              </div>
            ))}
            {busy && <p className="otto__bubble" style={{ color: "var(--ink-2)" }}>Otto is looking along the shelves…</p>}
            <div ref={end} />
          </div>
        ) : (
          <>
            <p className="otto__voice">“Tell me who it’s for, and I’ll pull three off the shelves.”</p>
            <div className="otto__chips">
              {STARTERS.map((s) => (
                <button key={s} type="button" className="otto__chip" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </>
        )}

        {error && (
          <Callout.Root color="red" size="1">
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <div className="otto__pill">
            <input
              id={describe}
              className="otto__input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={600}
              aria-label={talking ? "Tell Otto more" : "Describe who the gift is for"}
              placeholder={talking ? "What else do they like?" : "Describe who they are, what they love…"}
            />
            <button type="submit" className="otto__send" aria-label="Ask Otto" disabled={busy || !draft.trim()}>
              <ArrowUp size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
