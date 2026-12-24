import { describe, expect, it } from "vitest";
import { memoize } from "../src/worker/lib/memo";

describe("結果の使い回し（memoize）", () => {
  const setup = () => {
    let t = 0;
    let calls = 0;
    const args: number[] = [];
    const f = memoize(
      async (a: number) => {
        calls++;
        args.push(a);
        return `結果${calls}`;
      },
      60_000,
      () => t,
    );
    return { f, tick: (ms: number) => (t += ms), calls: () => calls, args };
  };

  it("時間内はもう計算しない（引数が違っても同じ結果）", async () => {
    const s = setup();
    expect(await s.f(1)).toBe("結果1");
    s.tick(59_999);
    expect(await s.f(2)).toBe("結果1");
    expect(s.calls()).toBe(1);
  });
  it("時間が過ぎたら、そのときの引数で計算し直す", async () => {
    const s = setup();
    await s.f(1);
    s.tick(60_000);
    expect(await s.f(2)).toBe("結果2");
    expect(s.args).toEqual([1, 2]);
  });
  it("計算中に重ねて呼ばれても、計算は 1 回", async () => {
    const s = setup();
    const [a, b] = await Promise.all([s.f(1), s.f(1)]);
    expect([a, b]).toEqual(["結果1", "結果1"]);
    expect(s.calls()).toBe(1);
  });
  it("失敗したら取っておかず、次は計算し直す", async () => {
    let n = 0;
    const f = memoize(async () => {
      n++;
      if (n === 1) throw new Error("一時的な失敗");
      return "成功";
    }, 60_000);
    await expect(f(undefined)).rejects.toThrow("一時的な失敗");
    expect(await f(undefined)).toBe("成功");
    expect(n).toBe(2);
  });
});
