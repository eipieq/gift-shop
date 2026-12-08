import { useEffect, useState } from "react";
import { Box, IconButton, TextField } from "@radix-ui/themes";
import { Search } from "lucide-react";
import { navigate } from "../router.ts";

// One box for both: a title to search for, or a link from a shop.
export default function FindForm({ initial = "" }: { initial?: string }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  return (
    <Box asChild maxWidth="560px">
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (v.length >= 2) navigate(`/find?q=${encodeURIComponent(v)}`);
      }}
    >
      <TextField.Root size="3" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a title or paste a link" aria-label="Search a title or paste a link">
        <TextField.Slot side="right">
          <IconButton type="submit" size="2" variant="ghost" aria-label="Search">
            <Search size={18} aria-hidden="true" />
          </IconButton>
        </TextField.Slot>
      </TextField.Root>
    </form>
    </Box>
  );
}
