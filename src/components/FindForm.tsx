import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { navigate } from "../router.ts";

// One box for both: a title to search for, or a link from a shop.
export default function FindForm({ initial = "" }: { initial?: string }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  return (
    <form
      className="find-form"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (v.length >= 2) navigate(`/find?q=${encodeURIComponent(v)}`);
      }}
    >
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a title or paste a link" aria-label="Search a title or paste a link" />
      <button type="submit" aria-label="Search">
        <Search className="icon" aria-hidden="true" />
      </button>
    </form>
  );
}
