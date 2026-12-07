import { useEffect, useState } from "react";
import Shop from "./pages/Shop.tsx";
import Counter from "./pages/Counter.tsx";
import Unwrap from "./pages/Unwrap.tsx";
import type { Item } from "./types.ts";

function giftIdFromPath() {
  const m = location.pathname.match(/^\/g\/([\w-]+)/);
  return m?.[1] ?? null;
}

export default function App() {
  const [giftId, setGiftId] = useState(giftIdFromPath);
  const [picked, setPicked] = useState<Item | null>(null);

  useEffect(() => {
    const onPop = () => setGiftId(giftIdFromPath());
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const goHome = () => {
    history.pushState(null, "", "/");
    setGiftId(null);
    setPicked(null);
    scrollTo(0, 0);
  };

  if (giftId) return <Unwrap id={giftId} onShop={goHome} />;
  if (picked) return <Counter item={picked} onBack={() => setPicked(null)} onDone={goHome} />;
  return <Shop onPick={(item) => { setPicked(item); scrollTo(0, 0); }} />;
}
