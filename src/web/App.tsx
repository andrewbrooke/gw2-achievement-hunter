import { useState } from "react";
import { forgetKey, loadKey, saveKey } from "./key.ts";
import { ToastProvider } from "./kit/ui.tsx";
import { Connect } from "./pages/Connect.tsx";
import { HuntPage } from "./pages/Hunt.tsx";

export function App() {
  const [key, setKey] = useState(loadKey);
  const connect = (k: string) => {
    saveKey(k);
    setKey(k);
  };
  const forget = () => {
    forgetKey();
    setKey(null);
  };
  return (
    <ToastProvider>
      {key ? <HuntPage key={key} apiKey={key} onForget={forget} /> : <Connect onConnect={connect} />}
    </ToastProvider>
  );
}
