// Which areas (achievement groups) the viewer has switched off, remembered in this browser. Kept as the ones
// switched off, not on, so an area added in a later patch starts on. Storage can be refused (a private window);
// the choice then lasts until the page closes.
import { useCallback, useState } from "react";

const KEY = "gw2-hidden-areas";

function load(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter(x => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function useHiddenAreas(): [Set<string>, (next: Set<string>) => void] {
  const [hidden, setHidden] = useState(load);
  const update = useCallback((next: Set<string>) => {
    setHidden(next);
    try {
      localStorage.setItem(KEY, JSON.stringify([...next]));
    } catch {
      // Refused: kept for this visit only.
    }
  }, []);
  return [hidden, update];
}
