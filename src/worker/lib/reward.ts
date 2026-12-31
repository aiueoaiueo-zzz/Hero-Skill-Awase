// お金のイベントの配分を、データベースの承認された合わせから数える（docs/DECISIONS.md CD）
import { allocateReward, type Reward } from "../../shared/reward";
import type { Env } from "../env";
import { excludedIds } from "./excluded";

const JST = 9 * 3600_000;

/** イベント期間中（日本時間の開始日 0 時〜終了日の翌日 0 時）に承認された、公開中の投稿の合わせを、承認された順に配る */
export async function rewardFor(env: Env, startsOn: string, endsOn: string, reward: Reward) {
  const from = new Date(Date.parse(startsOn + "T00:00:00Z") - JST).toISOString();
  const to = new Date(Date.parse(endsOn + "T00:00:00Z") - JST + 86400_000).toISOString();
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
