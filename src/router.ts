import { useEffect, useState } from "react";

// A tiny history router: real URLs, so Back works and links can be shared.
export function navigate(to: string) {
  if (to === location.pathname + location.search) return;
  history.pushState(null, "", to);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo({ top: 0 });
}

function useLocation<T>(read: () => T) {
  const [val, setVal] = useState(read);
  useEffect(() => {
    const on = () => setVal(read());
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return val;
}

export const usePath = () => useLocation(() => location.pathname);
export const useQuery = () => useLocation(() => new URLSearchParams(location.search).get("q")?.trim() ?? "");

// Same-page links that don't reload the app.
export function onLink(e: React.MouseEvent<HTMLAnchorElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.currentTarget;
  if (a.target || a.origin !== location.origin) return;
  e.preventDefault();
  navigate(a.pathname + a.search);
}

// The same, for a Silicon UI Breadcrumb crumb (its links render as plain <a>).
export const onCrumb = (e: React.MouseEvent<HTMLElement>) => onLink(e as React.MouseEvent<HTMLAnchorElement>);
