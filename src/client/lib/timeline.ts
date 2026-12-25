import type { TimelineItem } from "../../shared/types";
import { prefetch } from "./api";

// HS タイムラインの読み込みと、読んだところの記憶（画面とメニューの先読みで使う）

export type Tab = "random" | "new";
/** 1 回に読む件数 */
export const PAGE = 8;
/** この時間より前に読んだものは、画面を開き直したときに読み直す */
const KEEP_MS = 10 * 60 * 1000;

export type Feed = { at: number; order: string[]; items: TimelineItem[]; scroll: number };
/** タブごとに読んだところを覚えておく（詳細画面から戻ったときに、同じ並びと位置に戻す） */
export const memory: { tab: Tab; feeds: Partial<Record<Tab, Feed>> } = { tab: "random", feeds: {} };

/** 覚えている並び（KEEP_MS 以内に読んだもの） */
export const fresh = (t: Tab) => {
  const f = memory.feeds[t];
  return f && Date.now() - f.at < KEEP_MS ? f : undefined;
};

/** 最初の画面の読み込み先（id の一覧と先頭 PAGE 件。おすすめはサーバーで混ぜる） */
export const firstUrl = (t: Tab) => `/api/timeline?n=${PAGE}${t === "random" ? "&order=random" : ""}`;

/** 先読み（メニューを開いたときなど）。届いたものを、そのまま最初の画面に使う（docs/DECISIONS.md CC） */
export function prefetchTimeline() {
  if (!fresh(memory.tab)) prefetch(firstUrl(memory.tab)).catch(() => {});
}
