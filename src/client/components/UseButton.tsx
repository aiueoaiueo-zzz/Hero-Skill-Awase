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

// 押したときに飛び散る粒（角度・距離・色をずらして 12 個。docs/DECISIONS.md BZ）
const BURST = Array.from({ length: 12 }, (_, i) => ({
  a: i * 30 + (i % 2 ? 12 : 0),
  d: i % 2 ? 20 : 29,
  c: ["#ff6a00", "#ffb000", "#ff3d6e", "#2fd3ef"][i % 4],
  s: i % 3 === 0 ? 6 : 4,
}));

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
    <button className={`usebtn ${on ? "on" : ""}`} aria-pressed={on} aria-label={on ? `いいね（${n}）を取り消す` : `いいね（${n}）`} onClick={toggle}>
      <span className="ico" key={pop} aria-hidden="true">
        {on && pop > 0 && (
          <span className="burst">
            <i className="ring" />
            {BURST.map((p, i) => (
              <i key={i} style={{ "--a": `${p.a}deg`, "--d": `${p.d}px`, "--c": p.c, "--s": `${p.s}px` } as React.CSSProperties} />
            ))}
          </span>
        )}
        {/* 線の 👍（押すと塗りつぶし） */}
        <svg viewBox="0 0 24 24" width="22" height="22" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M7 10.5v9.5H4a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1h3Z" />
          <path d="M7 10.5 11 3a2.2 2.2 0 0 1 2.6 2.4l-.6 3.6h5.6a2 2 0 0 1 2 2.4l-1.4 6.8a2 2 0 0 1-2 1.8H7" />
        </svg>
      </span>
      {/* 0件でも数字の場所は空けておき、押した前後で👍が動かないようにする */}
      <b className={n > 0 ? undefined : "zero"} aria-hidden={n > 0 ? undefined : true}>{n > 0 ? n : 0}</b>
    </button>
  );
}
