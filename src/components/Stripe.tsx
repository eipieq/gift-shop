import { Fragment } from "react";
import { Snowflake } from "lucide-react";

const LINES = ["Happy holidays from APOLLO", "How well do you know them?", "Pick it, wrap it, find out"];

// The holiday banner under the sign: bold, moving slowly to the left.
export default function Stripe() {
  const run = (
    <span className="stripe__run">
      {[...LINES, ...LINES].map((l, i) => (
        <Fragment key={i}>
          <span>{l}</span>
          <Snowflake className="icon stripe__mark" aria-hidden="true" />
        </Fragment>
      ))}
    </span>
  );
  return (
    <div className="stripe" role="note" aria-label={LINES.join(". ")}>
      <div className="stripe__track" aria-hidden="true">
        {run}
        {run}
      </div>
    </div>
  );
}
