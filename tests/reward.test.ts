import { describe, expect, it } from "vitest";
import { allocateReward, DETAIL_IMAGE_RE, eventRange, fmtYen } from "../src/shared/reward";

// お金のイベント（お年玉チャレンジなど。docs/DECISIONS.md CD）の配分
const R = { perTiming: 10, capUser: 1000, capTotal: 30000 };
const rows = (x: string, n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ x, at: `2027-01-01T00:${String(from + i).padStart(4, "0")}Z` }));

describe("allocateReward", () => {
  it("1 件 10 円で、承認された件数ぶん", () => {
    const { users, paid } = allocateReward([...rows("aaa", 3), ...rows("bbb", 2)], R);
    expect(users.get("aaa")?.yen).toBe(30);
    expect(users.get("bbb")?.yen).toBe(20);
    expect(users.get("aaa")?.count).toBe(3);
    expect(paid).toBe(50);
  });
  it("1 人の上限で止まる", () => {
    const { users, paid } = allocateReward(rows("aaa", 150), R);
    expect(users.get("aaa")?.yen).toBe(1000);
    expect(users.get("aaa")?.count).toBe(100);
    expect(paid).toBe(1000);
  });
  it("全体の上限に届いたら、あとの合わせには配らない（早い者勝ち）", () => {
    const r = { perTiming: 10, capUser: 1000, capTotal: 1500 };
    const { users, paid } = allocateReward([...rows("aaa", 100), ...rows("bbb", 100, 100), ...rows("ccc", 10, 200)], r);
    expect(users.get("aaa")?.yen).toBe(1000);
    expect(users.get("bbb")?.yen).toBe(500);
    expect(users.has("ccc")).toBe(false);
    expect(paid).toBe(1500);
  });
  it("上限の端数は、残りだけを配る", () => {
    const { users, paid } = allocateReward(rows("aaa", 3), { perTiming: 10, capUser: null, capTotal: 25 });
    expect(users.get("aaa")?.yen).toBe(25);
    expect(paid).toBe(25);
  });
  it("X の ID の形でない名前・対象外の ID は数えない。@ 付き・大文字小文字は同じ人", () => {
    const { users, paid } = allocateReward(
      [{ x: "@Aaa", at: "1" }, { x: "aaa", at: "2" }, { x: "名前だけ", at: "3" }, { x: null, at: "4" }, { x: "admin", at: "5" }],
      R,
      new Set(["admin"]),
    );
    expect([...users.keys()]).toEqual(["aaa"]);
    expect(users.get("aaa")?.xId).toBe("Aaa");
    expect(users.get("aaa")?.yen).toBe(20);
    expect(paid).toBe(20);
  });
  it("金額はカンマ区切り", () => {
    expect(fmtYen(30000)).toBe("30,000");
  });
});

describe("eventRange・DETAIL_IMAGE_RE（docs/DECISIONS.md CE）", () => {
  it("開始の時刻は日本時間", () => {
    expect(new Date(eventRange("2027-01-01", "2027-01-07", "12:00").start).toISOString()).toBe("2027-01-01T03:00:00.000Z");
    expect(new Date(eventRange("2027-01-01", "2027-01-07").start).toISOString()).toBe("2026-12-31T15:00:00.000Z");
    expect(new Date(eventRange("2027-01-01", "2027-01-07").end).toISOString()).toBe("2027-01-07T15:00:00.000Z");
  });
  it("詳しい内容の画像のパス・URL", () => {
    expect(DETAIL_IMAGE_RE.test("/events/otoshidama-2027.jpg")).toBe(true);
    expect(DETAIL_IMAGE_RE.test("https://example.com/a.png")).toBe(true);
    expect(DETAIL_IMAGE_RE.test("javascript:alert(1).png")).toBe(false);
    expect(DETAIL_IMAGE_RE.test("/events/a.html")).toBe(false);
  });
});
