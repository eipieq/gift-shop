const LINE = "Happy holidays";
const EMOJI = "🎄 ⭐⭐⭐";

// The holiday banner under the sign: one greeting, moving slowly to the left.
export default function Stripe() {
  const run = (
    <span className="stripe__run">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="stripe__line">
          {LINE}
          <span className="stripe__emoji">{EMOJI}</span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="stripe" role="note" aria-label={LINE}>
      <div className="stripe__track" aria-hidden="true">
        {run}
        {run}
      </div>
    </div>
  );
}
