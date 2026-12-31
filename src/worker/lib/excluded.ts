import type { Env } from "../env";

/** ランキング・お金のイベントの対象外にする X の ID（管理画面の設定。1 行に 1 つ、小文字で比べる） */
export async function excludedIds(env: Env) {
  const r = await env.DB.prepare("SELECT value FROM settings WHERE key = 'ranking_excluded'").first<{ value: string }>();
  return new Set(
    String(r?.value ?? "")
      .split(/[\s,、]+/)
      .map((s) => s.trim().replace(/^[@＠]+/, "").toLowerCase())
      .filter(Boolean),
  );
}
