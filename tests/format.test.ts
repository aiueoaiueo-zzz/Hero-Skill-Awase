import { describe, expect, it } from "vitest";
import { fmtMd, fmtYmd } from "../src/client/lib/ui";

describe("日付の表示", () => {
  it("fmtMd：YYYY-MM-DD を「11/21（土）」に（曜日は日付どおり。ブラウザの時刻に左右されない）", () => {
    expect(fmtMd("2026-11-21")).toBe("11/21（土）");
    expect(fmtMd("2026-11-27")).toBe("11/27（金）");
    expect(fmtMd("2026-12-24")).toBe("12/24（木）");
    expect(fmtMd("2027-01-01")).toBe("1/1（金）");
  });
  it("fmtYmd：日時を 2026/12/05 の形に（月・日は 2 桁）", () => {
    // 時刻の差で日付が変わらない昼の時刻で確かめる
    expect(fmtYmd("2026-12-05T03:00:00.000Z")).toBe("2026/12/05");
    expect(fmtYmd("2026-01-09T03:00:00.000Z")).toBe("2026/01/09");
  });
});
