// お金のイベントの配分を、データベースの承認された合わせから数える（docs/DECISIONS.md CD）
import { allocateReward, type Reward } from "../../shared/reward";
import { eventRange } from "../../shared/reward";
import type { Env } from "../env";
import { excludedIds } from "./excluded";

/** イベント期間中（日本時間の開始日の開始の時刻〜終了日の翌日 0 時）に承認された、公開中の投稿の合わせを、承認された順に配る */
export async function rewardFor(env: Env, startsOn: string, endsOn: string, reward: Reward, startsTime?: string | null) {
  const w = eventRange(startsOn, endsOn, startsTime);
  const from = new Date(w.start).toISOString();
  const to = new Date(w.end).toISOString();
  const [excluded, rows] = await Promise.all([
    excludedIds(env),
    env.DB.prepare(
      `SELECT s.nickname AS x, t.reviewed_at AS at FROM timings t JOIN submissions s ON s.id = t.submission_id
        WHERE t.status = 'approved' AND t.hidden = 0 AND t.reviewed_at >= ? AND t.reviewed_at < ?
        ORDER BY t.reviewed_at, t.position, t.id`,
    )
      .bind(from, to)
      .all<{ x: string | null; at: string }>(),
  ]);
  return allocateReward(rows.results, reward, excluded);
}
