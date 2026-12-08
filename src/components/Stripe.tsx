const LINES: { text: string; emoji: string }[] = [
  { text: "Happy holidays from APOLLO", emoji: "🎄" },
  { text: "How well do you know them?", emoji: "💝" },
  { text: "Pick it, wrap it, find out", emoji: "🎁" },
];

// The holiday banner under the sign: bold, moving slowly to the left.
export default function Stripe() {
  const run = (
    <span className="stripe__run">
      {[...LINES, ...LINES].map(({ text, emoji }, i) => (
        <span key={i} className="stripe__line">
          <span className="stripe__emoji">{emoji}</span>
          {text}
        </span>
      ))}
    </span>
  );
  return (
    <div className="stripe" role="note" aria-label={LINES.map((l) => l.text).join(". ")}>
      <div className="stripe__track" aria-hidden="true">
        {run}
        {run}
      </div>
    </div>
  );
}
