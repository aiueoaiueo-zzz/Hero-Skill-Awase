import { currentEvent } from "../lib/events";
import { userEventBadges } from "../lib/event-badges";
import { Hono } from "hono";
import { PRIVATE_SETTING_KEYS } from "../../shared/constants";
import { badgeFor, eventBadgeKind, eventBadgeLabel, isXId, normalizeXId, type Tiers } from "../../shared/ranking";
import type { Bootstrap, PairResponse, PublicTiming, RankingResponse, TargetsResponse, TimelineItem, TimelineResponse, UserResponse, UserTiming } from "../../shared/types";
import type { AppEnv, Env } from "../env";
import { heroBySlug, listHeroes } from "../lib/heroes";
import { mediaUrl } from "../lib/media";
import { ensureShareCodes, SHARE_CODE_RE } from "../lib/share-code";
import { cachedRankingSummary } from "../lib/ranking";
import { getSettings } from "../lib/settings";

// 一般向け API：承認済み（status = 'approved'）のタイミングしか返さない（仕様 7-2）
export const publicRoutes = new Hono<AppEnv>();

// "/api" に付けたミドルウェアは /api 以下のすべて（管理画面の動画の配信も）に効くので、
// すでに Cache-Control が付いている応答は上書きしない（docs/DECISIONS.md BH）
publicRoutes.use("*", async (c, next) => {
  await next();
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
});

publicRoutes.get("/bootstrap", async (c) => {
  const [heroes, settings, pairs, ev] = await Promise.all([
    listHeroes(c.env),
    getSettings(c.env),
    c.env.DB.prepare("SELECT DISTINCT attacker_id AS a, target_id AS t FROM timings WHERE status = 'approved' AND hidden = 0").all<{ a: string; t: string }>(),
    currentEvent(c.env),
  ]);
  for (const k of PRIVATE_SETTING_KEYS) delete (settings as Partial<typeof settings>)[k];
  const publicAppUrl = (c.env.PUBLIC_APP_URL || new URL(c.req.url).origin).replace(/\/+$/, "");
  const registered: Record<string, string[]> = {};
  for (const r of pairs.results) (registered[r.a] ??= []).push(r.t);
  return c.json<Bootstrap>({ heroes, settings, turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || "", publicAppUrl, registered, stage: c.env.SITE_STAGE || "", event: ev.event, featured: ev.featured });
});

publicRoutes.get("/heroes/:slug/targets", async (c) => {
  const attacker = await heroBySlug(c.env, c.req.param("slug"));
  if (!attacker) return c.json({ error: "not_found" }, 404);
  const { results } = await c.env.DB.prepare(
    "SELECT DISTINCT target_id FROM timings WHERE attacker_id = ? AND status = 'approved' AND hidden = 0",
  )
    .bind(attacker.id)
    .all<{ target_id: string }>();
  return c.json<TargetsResponse>({ attacker, registeredTargetIds: results.map((r) => r.target_id) });
});

type TimingRow = {
  id: string;
  attack_type: PublicTiming["attackType"];
  cue_type: PublicTiming["cueType"];
  timing_text: string;
  note: string | null;
  video_key: string;
  reviewed_at: string;
  share_code: string | null;
  nickname: string | null;
  support_code: string | null;
  uses?: number;
};

/** 一般向けのタイミングの列（投稿者・👍の数つき）と、そのための結合 */
const TIMING_COLS = `t.id, t.attack_type, t.cue_type, t.timing_text, t.note, t.video_key, t.reviewed_at, t.share_code,
            s.nickname, s.support_code,
            (SELECT COUNT(*) FROM timing_uses u WHERE u.timing_id = t.id) AS uses`;
const TIMING_FROM = `FROM timings t JOIN submissions s ON s.id = COALESCE(t.credit_submission_id, t.submission_id)`;

publicRoutes.get("/pairs/:attacker/:target", async (c) => {
  const [attacker, target] = await Promise.all([
    heroBySlug(c.env, c.req.param("attacker")),
    heroBySlug(c.env, c.req.param("target")),
  ]);
  if (!attacker || !target) return c.json({ error: "not_found" }, 404);
  const { results } = await c.env.DB.prepare(
    `SELECT ${TIMING_COLS} ${TIMING_FROM}
      WHERE t.attacker_id = ? AND t.target_id = ? AND t.status = 'approved' AND t.hidden = 0
      ORDER BY t.reviewed_at, t.position`,
  )
    .bind(attacker.id, target.id)
    .all<TimingRow>();
  const timings = await toPublic(c.env, results);
  return c.json<PairResponse>({ attacker, target, timings });
});

/** DB の行を一般向けのタイミングにする（共有コードの発行・投稿者のバッジ付き） */
async function toPublic(env: Env, results: TimingRow[]): Promise<PublicTiming[]> {
  // 共有コードがまだないもの（この機能より前に承認されたもの）は、ここで発行する
  const missing = results.filter((r) => !r.share_code).map((r) => r.id);
  if (missing.length) {
    const codes = await ensureShareCodes(env, missing);
    for (const r of results) if (!r.share_code) r.share_code = codes.get(r.id) ?? null;
  }
  // 投稿者のバッジ（ランキングの対象の X の ID のときだけ）
  // バッジは累計のポイントで決まる（集計は 1 分のあいだ使い回す。docs/DECISIONS.md CC）
  const { users } = results.some((r) => isXId(normalizeXId(r.nickname))) ? await cachedRankingSummary(env) : { users: new Map() };
  const badgeOf = (raw: string | null) => {
    const x = normalizeXId(raw);
    return isXId(x) ? badgeFor(users.get(x.toLowerCase())?.total ?? 0) : null;
  };
  return results.map((r) => ({
    id: r.id,
    attackType: r.attack_type,
    cueType: r.cue_type,
    timingText: r.timing_text,
    note: r.note,
    videoUrl: mediaUrl(env, r.video_key)!,
    nickname: r.nickname || null,
    badge: badgeOf(r.nickname),
    supportCode: r.support_code || null,
    reviewedAt: r.reviewed_at,
    shareCode: r.share_code,
    uses: r.uses ?? 0,
  }));
}

/** タイムラインの 1 回で返す件数の上限 */
const TL_MAX = 20;

/** 行を、キャラの id を付けたタイムラインの項目にする（読み込んだ順のまま） */
async function timelineItems(env: Env, ids: string[]): Promise<TimelineItem[]> {
  if (!ids.length) return [];
  const { results } = await env.DB.prepare(
    `SELECT ${TIMING_COLS}, t.attacker_id AS a, t.target_id AS tg ${TIMING_FROM}
      WHERE t.id IN (${ids.map(() => "?").join(",")}) AND t.status = 'approved' AND t.hidden = 0`,
  )
    .bind(...ids)
    .all<TimingRow & { a: string; tg: string }>();
  const pub = await toPublic(env, results);
  const byId = new Map(pub.map((p, i) => [p.id, { ...p, attackerId: results[i].a, targetId: results[i].tg }]));
  return ids.map((id) => byId.get(id)).filter((x): x is TimelineItem => !!x);
}

/** 並びをランダムに混ぜる（Fisher–Yates） */
const shuffle = <X>(a: X[]) => {
  const r = new Uint32Array(a.length);
  crypto.getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * HS タイムライン：公開中のタイミングの id を全部と、先頭 n 件の中身（1 回の往復で最初の画面が出せる）。
 * 並びは承認の新しい順。?order=random なら「おすすめ」用にランダムに混ぜる。続きは /timeline/items で読む
 */
publicRoutes.get("/timeline", async (c) => {
  const n = Math.min(TL_MAX, Math.max(0, Number(c.req.query("n")) || 0));
  const { results } = await c.env.DB.prepare(
    "SELECT id FROM timings WHERE status = 'approved' AND hidden = 0 ORDER BY reviewed_at DESC, position DESC",
  ).all<{ id: string }>();
  const ids = results.map((r) => r.id);
  if (c.req.query("order") === "random") shuffle(ids);
  return c.json<TimelineResponse>({ ids, items: await timelineItems(c.env, ids.slice(0, n)) });
});

/** HS タイムラインの続き：?ids=a,b,c（最大 20 件）の中身を、その順で */
publicRoutes.get("/timeline/items", async (c) => {
  const ids = [...new Set((c.req.query("ids") || "").split(",").filter((x) => /^[A-Za-z0-9_-]{1,64}$/.test(x)))].slice(0, TL_MAX);
  return c.json<{ items: TimelineItem[] }>({ items: await timelineItems(c.env, ids) });
});

/**
 * 「使った」ボタン（docs/DECISIONS.md BZ）。body：{ client：ブラウザの ID, on：押した／取り消した }。
 * 1 つのタイミングに 1 つのブラウザから 1 回だけ。公開中のタイミングだけ。返すのは押した数
 */
const CLIENT_RE = /^[A-Za-z0-9_-]{16,64}$/;
publicRoutes.post("/timings/:id/use", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ client?: unknown; on?: unknown }>().catch(() => ({}) as { client?: unknown; on?: unknown });
  if (typeof body.client !== "string" || !CLIENT_RE.test(body.client) || typeof body.on !== "boolean") return c.json({ error: "invalid" }, 400);
  const t = await c.env.DB.prepare("SELECT id FROM timings WHERE id = ? AND status = 'approved' AND hidden = 0").bind(id).first();
  if (!t) return c.json({ error: "not_found" }, 404);
  if (body.on) await c.env.DB.prepare("INSERT OR IGNORE INTO timing_uses (timing_id, client_id, created_at) VALUES (?, ?, ?)").bind(id, body.client, new Date().toISOString()).run();
  else await c.env.DB.prepare("DELETE FROM timing_uses WHERE timing_id = ? AND client_id = ?").bind(id, body.client).run();
  const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM timing_uses WHERE timing_id = ?").bind(id).first<{ n: number }>();
  return c.json({ uses: n?.n ?? 0 });
});

/** ランキング（累計・今月） */
publicRoutes.get("/ranking", async (c) => {
  const r = await cachedRankingSummary(c.env);
  return c.json<RankingResponse>(r.view);
});

/** イベント期間中の「今の段階」で付くバッジ（バッジの設定がないイベントは null） */
const nowBadge = (ev: { badgeName: string | null; tiers: Tiers }, points: number, rank: number | null) => {
  if (!ev.badgeName) return null;
  const kind = eventBadgeKind(rank, points, ev.tiers);
  return kind ? { label: eventBadgeLabel(ev.badgeName, kind), kind } : null;
};

/** 投稿者のページ：その人のポイント・バッジ・順位と、投稿・修正した公開中の合わせ */
publicRoutes.get("/users/:xid", async (c) => {
  const xid = normalizeXId(c.req.param("xid"));
  if (!isXId(xid)) return c.json({ error: "not_found" }, 404);
  const db = c.env.DB;
  const [r, posts, fixes, heroes, codes, eventBadges] = await Promise.all([
    cachedRankingSummary(c.env),
    db
      .prepare(
        `SELECT t.id, t.attacker_id AS a, t.target_id AS tg, t.attack_type, t.cue_type, t.timing_text, t.reviewed_at AS at
           FROM timings t JOIN submissions s ON s.id = t.submission_id
          WHERE lower(ltrim(s.nickname, '@＠')) = lower(?) AND t.status = 'approved' AND t.hidden = 0`,
      )
      .bind(xid)
      .all<{ id: string; a: string; tg: string; attack_type: UserTiming["attackType"]; cue_type: UserTiming["cueType"]; timing_text: string; at: string }>(),
    db
      .prepare(
        `SELECT t.id, t.attacker_id AS a, t.target_id AS tg, t.attack_type, t.cue_type, t.timing_text, f.reviewed_at AS at
           FROM timings f JOIN submissions fs ON fs.id = f.submission_id JOIN timings t ON t.id = fs.replaces_timing_id
          WHERE lower(ltrim(fs.nickname, '@＠')) = lower(?) AND f.status = 'merged' AND t.status = 'approved' AND t.hidden = 0`,
      )
      .bind(xid)
      .all<{ id: string; a: string; tg: string; attack_type: UserTiming["attackType"]; cue_type: UserTiming["cueType"]; timing_text: string; at: string }>(),
    listHeroes(c.env),
    // 公開中の投稿・修正提案で入力された応援コード（大文字・小文字と前後の空白は無視して比べる）
    db
      .prepare(
        // 応援コードは大文字・小文字を区別するので、入力されたとおりに返す（同じ人の新しい入力を優先。docs/DECISIONS.md BW）
        `SELECT trim(s.support_code) AS code, max(s.created_at) AS at FROM submissions s
          WHERE lower(ltrim(s.nickname, '@＠')) = lower(?) AND trim(COALESCE(s.support_code, '')) <> ''
            AND (EXISTS (SELECT 1 FROM timings t WHERE t.submission_id = s.id AND t.status = 'approved' AND t.hidden = 0)
              OR EXISTS (SELECT 1 FROM timings f JOIN timings t ON t.id = s.replaces_timing_id
                          WHERE f.submission_id = s.id AND f.status = 'merged' AND t.status = 'approved' AND t.hidden = 0))
          GROUP BY trim(s.support_code) ORDER BY at DESC`,
      )
      .bind(xid)
      .all<{ code: string; at: string }>(),
    userEventBadges(c.env, xid),
  ]);
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const timings: UserTiming[] = [
    ...posts.results.map((x) => ({ ...x, kind: "post" as const })),
    ...fixes.results.map((x) => ({ ...x, kind: "fix" as const })),
  ]
    .filter((x) => byId.has(x.a) && byId.has(x.tg))
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((x) => ({
      id: x.id,
      kind: x.kind,
      attacker: byId.get(x.a)!,
      target: byId.get(x.tg)!,
      attackType: x.attack_type,
      cueType: x.cue_type,
      timingText: x.timing_text,
      at: x.at,
    }));
  const k = xid.toLowerCase();
  const u = r.users.get(k);
  const excluded = r.excluded.has(k);
  if (!u && !timings.length) return c.json({ error: "not_found" }, 404);
  const active = r.view.total !== null || !!r.view.event?.rows;
  const evRank = r.view.event?.rows ? (r.event?.rows.find((x) => x.xId.toLowerCase() === k)?.rank ?? null) : null;
  return c.json<UserResponse>({
    xId: u?.xId ?? xid,
    total: u?.total ?? 0,
    month: u?.month ?? 0,
    badge: u ? badgeFor(u.total) : null,
    rankTotal: r.view.total ? (r.total.find((x) => x.xId.toLowerCase() === k)?.rank ?? null) : null,
    rankMonth: r.view.month ? (r.month.find((x) => x.xId.toLowerCase() === k)?.rank ?? null) : null,
    rankingActive: active,
    event: r.event ? { name: r.event.info.name, badgeName: r.event.info.badgeName, tiers: r.event.info.tiers, points: u?.event ?? 0, rank: evRank, yen: r.event.reward ? (r.event.reward.users.get(k)?.yen ?? 0) : null, yenCount: r.event.reward?.users.get(k)?.count ?? 0, badge: nowBadge(r.event.info, u?.event ?? 0, excluded ? null : (r.event.rows.find((x) => x.xId.toLowerCase() === k)?.rank ?? null)) } : null,
    // 開催中のイベントの合わせ賞は、達成したらすぐ「獲得したイベントバッジ」に出す（順位のバッジは終了後に確定）
    eventBadges: [
      ...(() => {
        const info = r.event?.info;
        const kind = info?.badgeName ? eventBadgeKind(null, u?.event ?? 0, info.tiers) : null;
        return info?.badgeName && kind ? [{ label: eventBadgeLabel(info.badgeName, kind), kind, eventName: info.name, endsOn: info.endsOn }] : [];
      })(),
      ...eventBadges,
    ],
    showMonth: r.show.month,
    excluded,
    // 複数の応援コードが見つかったときは出さない（どれが本人のものか分からないため）
    // 1 種類だけのとき（大文字・小文字だけが違うものは同じコードとみなし、いちばん新しい入力のまま出す）
    supportCode: codes.results.length && new Set(codes.results.map((x) => x.code.toUpperCase())).size === 1 ? codes.results[0].code : null,
    timings,
  });
});

// 共有用の短いリンク：/s/<コード> → そのタイミングの詳細画面（承認済みのみ）
export const shortLinkRoutes = new Hono<AppEnv>();
shortLinkRoutes.get("/:code", async (c) => {
  const code = c.req.param("code").toLowerCase();
  if (!SHARE_CODE_RE.test(code)) return c.redirect("/", 302);
  const r = await c.env.DB.prepare(
    `SELECT t.id, a.slug AS a, h.slug AS t FROM timings t
       JOIN heroes a ON a.id = t.attacker_id JOIN heroes h ON h.id = t.target_id
      WHERE t.share_code = ? AND t.status = 'approved' AND t.hidden = 0`,
  )
    .bind(code)
    .first<{ id: string; a: string; t: string }>();
  if (!r) return c.redirect("/", 302);
  c.header("Cache-Control", "no-store");
  return c.redirect(`/h/${encodeURIComponent(r.a)}/${encodeURIComponent(r.t)}#t-${encodeURIComponent(r.id)}`, 302);
});
