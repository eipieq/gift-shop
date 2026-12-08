import { lazy, Suspense } from "react";
import { usePath } from "./router.ts";
import Shop from "./pages/Shop.tsx";
import Counter from "./pages/Counter.tsx";
import Unwrap from "./pages/Unwrap.tsx";
import Answer from "./pages/Answer.tsx";

const Lab = lazy(() => import("./pages/Lab.tsx"));
const Playground = lazy(() => import("./pages/Playground.tsx"));
const SearchLab = lazy(() => import("./pages/SearchLab.tsx"));

export default function App() {
  const path = usePath();
  if (import.meta.env.DEV && path.startsWith("/lab")) return <Suspense fallback={null}><Lab /></Suspense>;
  if (import.meta.env.DEV && path.startsWith("/playground/search")) return <Suspense fallback={null}><SearchLab /></Suspense>;
  if (import.meta.env.DEV && path.startsWith("/playground")) return <Suspense fallback={null}><Playground /></Suspense>;
  const gift = path.match(/^\/g\/([\w-]+)/);
  if (gift) return <Unwrap id={gift[1]} />;
  const sent = path.match(/^\/sent\/([\w-]+)/);
  if (sent) return <Answer id={sent[1]} />;
  const wrap = path.match(/^\/wrap\/([\w-]+)/);
  if (wrap) return <Counter itemId={wrap[1]} />;
  return <Shop path={path} />;
}
