import { useState } from "react";
import { api } from "../lib/api";

// 「使った」ボタン（docs/DECISIONS.md BZ）。ログインはないので、ブラウザに保存したランダムな ID で 1 回だけにする
const CLIENT_KEY = "hsUseClient";
const USED_KEY = "hsUsed";
function clientId() {
  try {
    let v = localStorage.getItem(CLIENT_KEY);
    if (!v) {
      v = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(CLIENT_KEY, v);
    }
    return v;
  } catch {
    return null;
  }
}
function usedSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}
function saveUsed(id: string, on: boolean) {
  try {
    const s = usedSet();
    if (on) s.add(id);
    else s.delete(id);
    localStorage.setItem(USED_KEY, JSON.stringify([...s]));
  } catch {
    // 保存できなくても数は送る
  }
}

export function UseButton({ id, uses }: { id: string; uses: number }) {
  const [on, setOn] = useState(() => usedSet().has(id));
  const [n, setN] = useState(uses);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);
  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const client = clientId();
    if (!client || busy) return;
    const next = !on;
    setOn(next);
    setN((x) => Math.max(0, x + (next ? 1 : -1)));
    if (next) setPop((p) => p + 1);
    setBusy(true);
    try {
      const r = await api<{ uses: number }>(`/api/timings/${encodeURIComponent(id)}/use`, { method: "POST", body: JSON.stringify({ client, on: next }) });
      setN(r.uses);
      saveUsed(id, next);
    } catch {
      setOn(!next);
      setN((x) => Math.max(0, x + (next ? -1 : 1)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button className={`usebtn ${on ? "on" : ""}`} aria-pressed={on} aria-label={on ? `Thanks!（${n}）を取り消す` : `Thanks!（${n}）`} onClick={toggle}>
      <span className="ico" key={pop} aria-hidden="true">👍</span>
      <span className="lb">Thanks!</span>
      <b>{n}</b>
    </button>
  );
}
