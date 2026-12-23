/**
 * 結果を ttl ミリ秒のあいだ取っておいて使い回す（同じ Worker の中だけ。docs/DECISIONS.md CC）。
 * 引数は計算し直すときだけ使う（取っておいた結果があるあいだは、引数が違っても同じ結果を返す）。
 * 計算中にもう一度呼ばれたら、同じ計算の結果を待つ。失敗した結果は取っておかない
 */
export function memoize<A, T>(fn: (arg: A) => Promise<T>, ttl: number, now: () => number = Date.now) {
  let hit: { at: number; p: Promise<T> } | null = null;
  return (arg: A): Promise<T> => {
    const t = now();
    if (hit && t - hit.at < ttl) return hit.p;
    const entry = { at: t, p: fn(arg) };
    hit = entry;
    entry.p.catch(() => {
      if (hit === entry) hit = null;
    });
    return entry.p;
  };
}
