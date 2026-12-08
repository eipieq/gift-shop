import type { Verdict } from "../types.ts";
import { ANSWERS } from "../verdicts.ts";

// "How well do they know you?" as four small tiles: a crayon drawing, faded back until you point at it or
// choose it, with the answer under it. One can be chosen; choosing again changes the answer.
export default function ReactionCards({ value, onPick }: { value: Verdict | null; onPick: (pick: Verdict) => void }) {
  // the looping drawing stays still for people who ask for less motion
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div className="reactions" role="group" aria-label="Your answer">
      {ANSWERS.map((a) => {
        const on = value === a.pick;
        return (
          <button
            key={a.pick}
            type="button"
            className="reaction"
            aria-pressed={on}
            onClick={() => onPick(a.pick)}
            onPointerEnter={(e) => !still && e.currentTarget.querySelector("video")?.play().catch(() => {})}
            onPointerLeave={(e) => !on && e.currentTarget.querySelector("video")?.pause()}
          >
            <span className="reaction__art" aria-hidden="true">
              {a.art.video ? (
                <video src={still ? undefined : a.art.video} poster={a.art.src} autoPlay={on && !still} muted loop playsInline preload="metadata" />
              ) : (
                <img src={a.art.src} alt="" loading="lazy" decoding="async" style={a.art.focus ? { objectPosition: a.art.focus } : undefined} />
              )}
            </span>
            <span className="reaction__label">
              <a.Icon size={14} aria-hidden="true" />
              {a.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
