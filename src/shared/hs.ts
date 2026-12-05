// 合わせられるかの判定（docs/DECISIONS.md X・Z）
import { NG_ATTACK_TYPES, type AttackType } from "./constants";
import type { Hero, HsInvincible } from "./types";

type HsInfo = Pick<Hero, "ngAttacks" | "hsAttackTime" | "hsInvincible"> & { cardMuTime?: number | null; id?: string };

/**
 * 秒数の判定では HS 不可でも、HS の投稿を受け付ける組み合わせ（攻撃側 → 相手。docs/DECISIONS.md BY）。
 * 実際には合わせられると確認できたもの。見た目（不可の表示など）は今のまま
 */
const HS_ALLOW: ReadonlySet<string> = new Set([
  // ポプテピ → エミリア・ラヴィ・トマス
  "01JHEROES00000000000000090>01JHEROES00000000000000024",
  "01JHEROES00000000000000090>01JHEROES00000000000000064",
  "01JHEROES00000000000000090>01JHEROES00000000000000040",
]);
export const hsAllowed = (attacker: HsInfo | null | undefined, target: HsInfo | null | undefined) =>
  !!attacker?.id && !!target?.id && HS_ALLOW.has(`${attacker.id}>${target.id}`);

/** 相手の HS の無敵時間＋相手の無発動カードの発生が、自分の HS のダメージ発生より短い（docs/DECISIONS.md BE）。
 *  short：足りない場面（無敵時間が場面で変わるキャラは場面ごとに比べる。sec は無敵時間だけの値）。all：全部の場面で足りない。
 *  cardTime：足した無発動カードの発生（相手が未入力なら 0） */
export type HsJudge = { attackTime: number; cardTime: number; short: HsInvincible[]; all: boolean } | null;

/** 自分の HS で、相手の HS 明けに時間が足りるか。足りない場面があるときだけ返す（HS が不可のキャラ・情報が足りないときは null） */
export function hsJudge(attacker: HsInfo | null | undefined, target: HsInfo | null | undefined): HsJudge {
  if (!attacker || !target || attacker.ngAttacks.includes("hs")) return null;
  const a = attacker.hsAttackTime;
  const list = target.hsInvincible;
  if (a == null || !list.length) return null;
  const card = target.cardMuTime ?? 0;
  // 足し算の誤差（0.1 + 0.2 など）で判定が変わらないよう、0.01 秒単位にそろえて比べる
  const short = list.filter((v) => Math.round((v.sec + card) * 100) < Math.round(a * 100));
  return short.length ? { attackTime: a, cardTime: card, short, all: short.length === list.length } : null;
}

/** 合わせ不可（存在しない）の攻撃方法：自分のキャラで「不可」にしたもの＋全部の場面で時間が足りない HS */
export function blockedAttacks(attacker: HsInfo | null | undefined, target: HsInfo | null | undefined): Set<AttackType> {
  const s = new Set<AttackType>(NG_ATTACK_TYPES.filter((k) => attacker?.ngAttacks.includes(k)));
  if (hsJudge(attacker, target)?.all && !hsAllowed(attacker, target)) s.add("hs");
  return s;
}

/** 秒の表示（1.5 → 「1.5秒」、2 → 「2秒」） */
export const fmtSec = (n: number) => `${Number(n.toFixed(2))}秒`;

/** 無敵時間の表示（「7.34秒」「4.7秒（最短距離時）」「1,2回目 1.3秒／3回目 5.5秒」） */
export const fmtInvincible = (list: HsInvincible[]) =>
  list.length === 1 && list[0].label
    ? `${fmtSec(list[0].sec)}（${list[0].label}）`
    : list.map((v) => (v.label ? `${v.label} ${fmtSec(v.sec)}` : fmtSec(v.sec))).join("／");

/** 管理画面の入力欄用（「7.34」「最短距離時:4.7」「1,2回目:1.3 / 3回目:5.5」） */
export const invincibleToText = (list: HsInvincible[]) => list.map((v) => (v.label ? `${v.label}:${v.sec}` : String(v.sec))).join(" / ");

/** 管理画面の入力を読む。空なら []、読めなければ null */
export function parseInvincibleText(text: string): HsInvincible[] | null {
  const t = text.trim();
  if (!t) return [];
  const list: HsInvincible[] = [];
  for (const part of t.split(/[/／]/)) {
    const m = part.trim().match(/^(?:(.+?)\s*[:：]\s*)?([0-9]+(?:\.[0-9]+)?)\s*秒?$/);
    if (!m) return null;
    const sec = Number(m[2]);
    if (!(sec >= 0 && sec <= 60)) return null;
    list.push({ label: (m[1] ?? "").trim(), sec: Math.round(sec * 100) / 100 });
  }
  return list.length > 6 ? null : list;
}
