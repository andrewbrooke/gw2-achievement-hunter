// The time the countdowns count from, ticking every 30 seconds through one timer for the whole list.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Now = createContext(Date.now());

export function NowProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  return <Now.Provider value={now}>{children}</Now.Provider>;
}

export const useNow = () => useContext(Now);
