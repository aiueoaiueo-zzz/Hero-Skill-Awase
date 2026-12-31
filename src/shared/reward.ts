// お金のイベント（お年玉チャレンジなど。docs/DECISIONS.md CD）の配分。画面とサーバーの両方で使う
import { isXId, normalizeXId } from "./ranking";

/** 1 件の金額と上限（円） */
export type Reward = { perTiming: number; capUser: number | null; capTotal: number | null };
/** 1 人分（xId は最初に見た書き方） */
export type RewardUser = { xId: string; yen: number; count: number; at: string };

/**
 * 承認された順（早い順）に、1 件ずつ金額を配る（早い者勝ち）。
 * 1 人の上限に届いた人と、全体の上限に届いたあとの合わせには配らない。
 * X の ID の形でない投稿者・対象外の ID（小文字）には配らない。
 */
export function allocateReward(rows: { x: string | null; at: string }[], reward: Reward, excluded: Set<string> = new Set()) {
  const users = new Map<string, RewardUser>();
  let paid = 0;
  for (const r of rows) {
    const x = normalizeXId(r.x);
    if (!isXId(x)) continue;
    const k = x.toLowerCase();
    if (excluded.has(k)) continue;
    const u = users.get(k) ?? { xId: x, yen: 0, count: 0, at: "" };
    const give = Math.min(reward.perTiming, reward.capUser == null ? Infinity : reward.capUser - u.yen, reward.capTotal == null ? Infinity : reward.capTotal - paid);
    if (give <= 0) continue;
    u.yen += give;
    u.count++;
    u.at = r.at;
    paid += give;
    users.set(k, u);
  }
  return { users, paid };
}

/** 金額の表示（3 けたごとにカンマ） */
export const fmtYen = (n: number) => n.toLocaleString("ja-JP");

/** イベントの始まり（日本時間の開始日・時刻）と終わり（終了日の翌日 0 時）を UTC のミリ秒で（docs/DECISIONS.md CE） */
export const eventRange = (startsOn: string, endsOn: string, startsTime?: string | null) => ({
  start: Date.parse(`${startsOn}T${startsTime || "00:00"}:00Z`) - 9 * 3600_000,
  end: Date.parse(endsOn + "T00:00:00Z") - 9 * 3600_000 + 86400_000,
});

/** X のポストの URL（https://x.com/ID/status/数字）か。埋め込みには twitter.com の形にして渡す */
export const X_POST_RE = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/(\d{1,25})(?:[/?#].*)?$/;
export const embedPostUrl = (u: string) => {
  const m = u.trim().match(/^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,25})/);
  return m ? `https://twitter.com/${m[1]}/status/${m[2]}` : null;
};
