// 試作版の便利関数を移植

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(message: string) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  // 長い文は読み終わるまで出しておく
  toastTimer = setTimeout(() => el.classList.remove("show"), Math.min(8000, Math.max(2000, message.length * 90)));
}

export async function copyText(text: string, done = "コピーしました", fail = "コピーできませんでした") {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast(fail);
  }
}

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];
/** 日付（YYYY-MM-DD）を「11/21（土）」に */
export const fmtMd = (d: string) => {
  const t = new Date(d + "T00:00:00Z");
  return `${t.getUTCMonth() + 1}/${t.getUTCDate()}（${WEEK[t.getUTCDay()]}）`;
};

/** 日時を「2026/12/05」に（ブラウザの時刻で） */
export const fmtYmd = (s: string) => {
  const d = new Date(s);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`;
};

export const fmtDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("ja-JP") : "");

export const fmtSize = (b: number) =>
  b >= 1024 ** 3 ? (b / 1024 ** 3).toFixed(2) + "GB" : (b / 1024 ** 2).toFixed(1) + "MB";

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** 1 行分：エスケープしてから **太字** だけを当てる */
export const inlineMd = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

/**
 * 簡易書式（## 見出し、- 箇条書き、1. 番号付き、**太字**、空行で段落）。
 * 必ずエスケープしてから書式を当てる（HTML はそのまま表示しない）。
 */
export function mdLite(text: string): string {
  const out: string[] = [];
  let list: { t: "ul" | "ol"; items: string[] } | null = null;
  let para: string[] = [];
  const flushP = () => {
    if (para.length) {
      out.push(`<p>${para.map(inlineMd).join("<br>")}</p>`);
      para = [];
    }
  };
  const flushL = () => {
    if (list) {
      out.push(`<${list.t}>${list.items.map((i) => `<li>${inlineMd(i)}</li>`).join("")}</${list.t}>`);
      list = null;
    }
  };
  for (const raw of String(text).split("\n")) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if (!line) {
      flushP();
      flushL();
      continue;
    }
    if ((m = line.match(/^##\s+(.*)/))) {
      flushP();
      flushL();
      out.push(`<h2>${inlineMd(m[1])}</h2>`);
      continue;
    }
    if ((m = line.match(/^[-・]\s*(.*)/))) {
      flushP();
      if (!list || list.t !== "ul") {
        flushL();
        list = { t: "ul", items: [] };
      }
      list.items.push(m[1]);
      continue;
    }
    if ((m = line.match(/^\d+[.．]\s*(.*)/))) {
      flushP();
      if (!list || list.t !== "ol") {
        flushL();
        list = { t: "ol", items: [] };
      }
      list.items.push(m[1]);
      continue;
    }
    flushL();
    para.push(line);
  }
  flushP();
  flushL();
  return out.join("");
}

/** 受付番号の入力をそろえる（全角の英数字・ハイフンを半角に、大文字に。前後の空白を消す） */
export const normCode = (s: string) =>
  s
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９－ー]/g, (ch) => (ch === "－" || ch === "ー" ? "-" : String.fromCharCode(ch.charCodeAt(0) - 0xfee0)))
    .toUpperCase();
