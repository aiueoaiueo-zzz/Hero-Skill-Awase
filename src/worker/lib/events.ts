// イベント（キャンペーン）と「今週のキャラ」（docs/DECISIONS.md AL）
import type { EventInfo, FeaturedHero, PublicEvent } from "../../shared/types";
import type { Env } from "../env";
import { rewardFor } from "./reward";

/** 日本時間の今日（YYYY-MM-DD） */
export const todayJst = (now = Date.now()) => new Date(now + 9 * 3600_000).toISOString().slice(0, 10);

type EventRow = {
  id: string; name: string; starts_on: string; ends_on: string; goal: number | null;
  badge_name: string | null; tier_low: number | null; tier_mid: number | null; tier_high: number | null; finalized_at: string | null; badge_count?: number;
  reward_yen: number | null; reward_cap_user: number | null; reward_cap_total: number | null;
};
/** events の読み出しに使う列 */
export const EVENT_COLS = "id, name, starts_on, ends_on, goal, badge_name, tier_low, tier_mid, tier_high, finalized_at, reward_yen, reward_cap_user, reward_cap_total";
type FeaturedRow = { id: string; hero_id: string; starts_on: string; ends_on: string };
export const toEvent = (r: EventRow): EventInfo => ({
  id: r.id,
  name: r.name,
  startsOn: r.starts_on,
  endsOn: r.ends_on,
  goal: r.goal,
  badgeName: r.badge_name,
  tiers: { low: r.tier_low, mid: r.tier_mid, high: r.tier_high },
  finalizedAt: r.finalized_at,
  badgeCount: r.badge_count ?? 0,
  reward: r.reward_yen ? { perTiming: r.reward_yen, capUser: r.reward_cap_user, capTotal: r.reward_cap_total } : null,
});
export type { EventRow };
const toFeatured = (r: FeaturedRow): FeaturedHero => ({ id: r.id, heroId: r.hero_id, startsOn: r.starts_on, endsOn: r.ends_on });

export async function listEvents(env: Env): Promise<{ events: EventInfo[]; featured: FeaturedHero[] }> {
  const [e, f] = await env.DB.batch([
    env.DB.prepare(`SELECT ${EVENT_COLS}, (SELECT COUNT(*) FROM event_badges b WHERE b.event_id = events.id) AS badge_count FROM events ORDER BY starts_on DESC, created_at DESC`),
    env.DB.prepare("SELECT id, hero_id, starts_on, ends_on FROM featured_heroes ORDER BY starts_on, created_at"),
  ]);
  return { events: (e.results as EventRow[]).map(toEvent), featured: (f.results as FeaturedRow[]).map(toFeatured) };
}

/** 一般向け：今日開催中のイベント（複数あれば開始が新しいもの）と、今日の今週のキャラ */
export async function currentEvent(env: Env, today = todayJst()): Promise<{ event: PublicEvent | null; featured: Omit<FeaturedHero, "id">[] }> {
  const [e, f] = await env.DB.batch([
    env.DB.prepare(`SELECT ${EVENT_COLS} FROM events WHERE starts_on <= ?1 AND ends_on >= ?1 ORDER BY starts_on DESC LIMIT 1`).bind(today),
    env.DB.prepare("SELECT id, hero_id, starts_on, ends_on FROM featured_heroes WHERE starts_on <= ?1 AND ends_on >= ?1 ORDER BY starts_on").bind(today),
  ]);
  const ev = (e.results as EventRow[])[0];
  // 進み具合：イベント期間中（日本時間の開始日 0 時〜終了日の翌日 0 時）に承認されたタイミングの数（docs/DECISIONS.md AZ）
  let filled = 0;
  if (ev) {
    const JST = 9 * 3600_000;
    const from = new Date(Date.parse(ev.starts_on + "T00:00:00Z") - JST).toISOString();
    const to = new Date(Date.parse(ev.ends_on + "T00:00:00Z") - JST + 86400_000).toISOString();
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM timings WHERE status = 'approved' AND hidden = 0 AND reviewed_at >= ? AND reviewed_at < ?").bind(from, to).first<{ n: number }>();
    filled = r?.n ?? 0;
  }
  const info = ev ? toEvent(ev) : null;
  // お金のイベントは、今までに配った金額の合計も（docs/DECISIONS.md CD）
  const paid = info?.reward ? (await rewardFor(env, info.startsOn, info.endsOn, info.reward)).paid : null;
  return {
    event: info ? { ...info, filled, paid } : null,
    featured: (f.results as FeaturedRow[]).map(toFeatured).map(({ heroId, startsOn, endsOn }) => ({ heroId, startsOn, endsOn })),
  };
}
