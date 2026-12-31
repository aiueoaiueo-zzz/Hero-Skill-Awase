import { z } from "zod";
import { ATTACK_TYPES, CONTACT_KINDS, CONTACT_LIMITS, CUE_TYPES, LIMITS } from "./constants";
import { X_ID_RE, normalizeXId } from "./ranking";
import { DETAIL_IMAGE_RE } from "./reward";

// 文字数は「文字」単位で数える（絵文字なども 1 文字。D1 の length() と同じ数え方）
const chars = (s: string) => Array.from(s).length;
const text = (max: number) => z.string().trim().refine((s) => chars(s) <= max, { message: `${max}文字以内で入力してください` });
const optText = (max: number) =>
  z
    .string()
    .nullish()
    .transform((s) => (s ?? "").trim())
    .refine((s) => chars(s) <= max, { message: `${max}文字以内で入力してください` })
    .transform((s) => s || null);

export const attackTypeSchema = z.enum(ATTACK_TYPES.map(([k]) => k) as [string, ...string[]]);
export const cueTypeSchema = z.enum(CUE_TYPES.map(([k]) => k) as [string, ...string[]]);

export const timingInputSchema = z.object({
  attackType: attackTypeSchema,
  cueType: cueTypeSchema,
  timingText: text(LIMITS.timingText).refine((s) => s.length > 0, { message: "合わせるタイミングを入力してください" }),
  note: optText(LIMITS.note),
  videoKey: z.string().min(1).max(200),
});

/** 投稿者の X の ID（任意）。先頭の @ は外して保存する */
export const xIdSchema = z
  .string()
  .nullish()
  .transform((s) => normalizeXId(s))
  .refine((s) => !s || X_ID_RE.test(s), { message: "X の ID は英数字と _ の 15 文字までで入力してください" })
  .transform((s) => s || null);

/** このブラウザで投稿したもの（受付番号と取り下げ用キー）。修正提案で、元の投稿の本人か確かめるのに使う */
const ownedItemsSchema = z
  .array(z.object({ code: z.string().regex(/^HS-[A-Z0-9]{6}$/), deleteKey: z.string().min(1).max(128) }))
  .max(200);

export const entryInputSchema = z.object({
  attackerId: z.string().min(1).max(40),
  targetId: z.string().min(1).max(40),
  /** 投稿者の X の ID（任意） */
  nickname: xIdSchema,
  supportCode: optText(LIMITS.supportCode),
  replacesTimingId: z.string().max(40).nullish(),
  /** 修正提案のとき：このブラウザで投稿したもの（本人なら一部の修正でよい。docs/DECISIONS.md BJ） */
  ownerItems: ownedItemsSchema.optional(),
  timings: z.array(timingInputSchema).min(1).max(LIMITS.timingsPerSubmission),
  turnstileToken: z.string().max(4096).optional(),
  uploadTicket: z.string().max(64).optional(),
});

export const uploadRequestSchema = z.object({
  turnstileToken: z.string().max(4096).optional(),
  files: z
    .array(
      z.object({
        size: z.number().int().positive().max(LIMITS.videoBytes),
        contentType: z.literal("video/mp4"),
      }),
    )
    .min(1)
    .max(LIMITS.timingsPerSubmission),
});

export const withdrawSchema = z.object({ deleteKey: z.string().min(1).max(128) });
/** このブラウザで投稿したもの（受付番号と取り下げ用キー）。投稿者情報の変更申請・取り下げに使う */
const ownedSchema = z
  .array(z.object({ code: z.string().regex(/^HS-[A-Z0-9]{6}$/), deleteKey: z.string().min(1).max(128) }))
  .min(1)
  .max(LIMITS.posterChangeItems);
export const posterChangeSchema = z.object({ items: ownedSchema, nickname: xIdSchema, supportCode: optText(LIMITS.supportCode) });
export const posterChangeWithdrawSchema = z.object({ items: ownedSchema });
export const ownerCheckSchema = z.object({ items: ownedItemsSchema });
export const codeSchema = z.string().regex(/^HS-[A-Z0-9]{6}$/);

/** 管理：公開中のタイミングの内容を直す（動画はそのまま） */
export const timingEditSchema = z.object({
  attackType: attackTypeSchema,
  cueType: cueTypeSchema,
  timingText: text(LIMITS.timingText).refine((s) => s.length > 0, { message: "合わせるタイミングを入力してください" }),
  note: optText(LIMITS.note),
});

export const approveSchema = z.object({
  edits: z
    .object({
      attackType: attackTypeSchema,
      cueType: cueTypeSchema,
      timingText: text(LIMITS.timingText).refine((s) => s.length > 0, { message: "合わせるタイミングを入力してください" }),
      note: optText(LIMITS.note),
    })
    .optional(),
});

export const rejectSchema = z.object({ reason: optText(LIMITS.rejectReason) });

export const settingsSchema = z.object({
  owner_support_code: optText(LIMITS.supportCode).transform((s) => s ?? "").optional(),
  notices: z.string().max(5000).optional(),
  about: z.string().max(20000).optional(),
  terms: z.string().max(20000).optional(),
  operator_name: z.string().trim().max(40).optional(),
  operator_x: z.string().trim().max(20).transform((s) => s.replace(/^[@＠]+/, "")).optional(),
  operator: z.string().max(5000).optional(),
  ranking_excluded: z.string().max(3000).optional(),
  ranking_show_total: z.enum(["0", "1"]).optional(),
  ranking_show_month: z.enum(["0", "1"]).optional(),
  ranking_show_event: z.enum(["0", "1"]).optional(),
});

// キャラ管理
export const heroNameSchema = z
  .string()
  .trim()
  .min(1, "名前を入力してください")
  .refine((s) => chars(s) <= 40, { message: "名前は40文字以内です" });
export const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "slug は英小文字・数字・ハイフン（先頭は英数字、40文字以内）です");
export const heroAddSchema = z.object({
  items: z.array(z.object({ name: heroNameSchema, slug: slugSchema.optional() })).min(1).max(200),
});
/** HS の時間（秒）。0〜60、小数第 2 位まで。null で未入力 */
const hsSeconds = z
  .number()
  .min(0, "0 以上で入力してください")
  .max(60, "60 秒以下で入力してください")
  .transform((n) => Math.round(n * 100) / 100)
  .nullable()
  .optional();

export const heroPatchSchema = z.object({
  name: heroNameSchema.optional(),
  slug: slugSchema.optional(),
  // 正式名称：空文字で未設定に戻す
  fullName: z
    .string()
    .trim()
    .refine((s) => chars(s) <= 60, { message: "正式名称は60文字以内です" })
    .transform((s) => s || null)
    .nullable()
    .optional(),
  // HS の情報（null で未入力に戻す）
  ngAttacks: z.array(z.enum(["hs", "normal", "action", "card"])).max(4).optional(),
  hsAttackTime: hsSeconds,
  // ダメージ発生の補足（例「2回目以降」。空で消す）
  hsAttackLabel: z.string().trim().max(20).optional(),
  // ダメージ継続時間（秒）。-1 は「−」、null で未入力
  hsDamageDuration: z.union([z.literal(-1), hsSeconds.unwrap().unwrap()]).nullable().optional(),
  // 無発動カードの発生（秒）。null で未入力
  cardMuTime: z.number().min(0).max(10).transform((n) => Math.round(n * 100) / 100).nullable().optional(),
  // HS のダメージ発生（パターンごと。[] で未入力に戻す。最初のパターンを判定・並び替えに使う。docs/DECISIONS.md AS）
  hsAttack: z
    .array(z.object({ label: z.string().trim().max(20), sec: z.number().min(0).max(60).transform((n) => Math.round(n * 100) / 100) }))
    .max(6)
    .optional(),
  // HS の無敵時間（場面ごと。[] で未入力に戻す）
  hsInvincible: z
    .array(z.object({ label: z.string().trim().max(20), sec: z.number().min(0).max(60).transform((n) => Math.round(n * 100) / 100) }))
    .max(6)
    .optional(),
  role: z.enum(["attacker", "gunner", "sprinter", "tank"]).nullable().optional(),
  hsAttackImportance: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).nullable().optional(),
  hsTargetImportance: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().optional(),
  // 重要タグ（HS合わせ適性だけ。docs/DECISIONS.md AT）
  hsAttackKey: z.boolean().optional(),
});
export const heroMoveSchema = z.object({ dir: z.union([z.literal(-1), z.literal(1)]) });

// お問い合わせ
export const contactSchema = z.object({
  kind: z.enum(CONTACT_KINDS.map(([k]) => k) as [string, ...string[]]),
  ref: optText(CONTACT_LIMITS.ref),
  body: text(CONTACT_LIMITS.body).refine((s) => chars(s) >= CONTACT_LIMITS.bodyMin, { message: `内容は${CONTACT_LIMITS.bodyMin}文字以上で入力してください` }),
  replyTo: optText(CONTACT_LIMITS.replyTo),
  turnstileToken: z.string().max(4096).optional(),
});
export const contactStatusSchema = z.object({ status: z.enum(["open", "done"]) });

/** 管理：投稿者の X の ID を直す（空で消す） */
export const posterSchema = z.object({ nickname: xIdSchema });

/** イベント・今週のキャラ（docs/DECISIONS.md AL）。日付は日本時間の YYYY-MM-DD */
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "日付は YYYY-MM-DD で入力してください");
/** バッジの段階になるポイント（0.5 刻み。空は使わない） */
const tierSchema = z.number().min(0.5).max(100000).multipleOf(0.5).nullable().optional();
export const eventSchema = z
  .object({
    name: z.string().trim().min(1, "イベント名を入力してください").max(40),
    startsOn: dateSchema,
    endsOn: dateSchema,
    goal: z.number().int().min(1).max(100000).nullable().optional(),
    // イベントのバッジ（docs/DECISIONS.md BM）。名前が空ならバッジは付けない
    badgeName: z.string().trim().max(20).nullable().optional(),
    tierLow: tierSchema,
    tierMid: tierSchema,
    tierHigh: tierSchema,
    // お金のイベント（docs/DECISIONS.md CD）。1 件の金額が空なら今までどおりポイントのイベント
    rewardYen: z.number().int().min(1).max(100000).nullable().optional(),
    rewardCapUser: z.number().int().min(1).max(10000000).nullable().optional(),
    rewardCapTotal: z.number().int().min(1).max(100000000).nullable().optional(),
    // 開始の時刻と、詳しい内容の画像（docs/DECISIONS.md CE）
    startsTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullable().optional(),
    detailImage: z.string().trim().max(300).regex(DETAIL_IMAGE_RE, "画像のパスか URL を入れてください").nullable().optional().or(z.literal("")),
  })
  .refine((v) => v.endsOn >= v.startsOn, { message: "終了日は開始日以降にしてください" })
  .refine(
    (v) => {
      const t = [v.tierLow, v.tierMid, v.tierHigh].filter((x): x is number => x != null);
      return t.every((x, i) => i === 0 || x > t[i - 1]);
    },
    { message: "バッジのポイントは ナイス ＜ グッド ＜ ベスト にしてください" },
  );
export const featuredSchema = z
  .object({ heroId: z.string().min(1), startsOn: dateSchema, endsOn: dateSchema })
  .refine((v) => v.endsOn >= v.startsOn, { message: "終了日は開始日以降にしてください" });
