// The shop sign: APOLLO in neon tubes, mounted on a dark backboard.
export default function NeonSign({ small = false }: { small?: boolean }) {
  return (
    <div className={`neon ${small ? "neon--small" : ""}`} role="img" aria-label="APOLLO">
      <span className="neon__word" aria-hidden="true">
        {"APOLLO".split("").map((ch, i) => (
          <span key={i} className={`neon__letter ${i === 3 ? "neon__letter--flicker" : ""}`}>
            {ch}
          </span>
        ))}
      </span>
      {!small && <span className="neon__sub" aria-hidden="true">books · records · films</span>}
    </div>
  );
}
