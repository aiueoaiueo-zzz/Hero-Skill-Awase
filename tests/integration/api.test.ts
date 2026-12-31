import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { EventInfo, PairResponse, TimelineItem, TimelineResponse } from "../../src/shared/types";

const BASE = (process.env.IT_BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("結合テストはデータを書き換えるので、ローカルの Worker にだけつなぐ");

// サンプルデータ（scripts/dev-sample.sql）
const ATARI = "01JHEROES00000000000000001";
const JEANNE = "01JHEROES00000000000000006";
const APPROVED = ["devsample-t1", "devsample-t2", "devsample-t3", "devsample-t4", "devsample-t7"];
const NOT_PUBLIC = ["devsample-t5", "devsample-t6", "devsample-t8"];

const req = async (method: string, path: string, body?: unknown, raw?: string) => {
  const res = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: body !== undefined || raw !== undefined ? { "Content-Type": "application/json" } : {},
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* JSON でない応答 */
  }
  return { status: res.status, json, headers: res.headers };
};
const get = (p: string) => req("GET", p);
const post = (p: string, b?: unknown) => req("POST", p, b);

let slugs: Record<string, string> = {};
beforeAll(async () => {
  const r = await get("/api/bootstrap");
  expect(r.status).toBe(200);
  slugs = Object.fromEntries(r.json.heroes.map((h: { id: string; slug: string }) => [h.id, h.slug]));
});

describe("一般向けの読み取り", () => {
  it("bootstrap：承認済みがある組み合わせだけ registered に入る（承認待ちだけの Voidoll → 13 は入らない）", async () => {
    const r = await get("/api/bootstrap");
    expect(r.json.registered[ATARI]).toEqual(expect.arrayContaining([JEANNE]));
    expect(r.json.registered["01JHEROES00000000000000009"]).toBeUndefined();
  });

  it("組み合わせ：承認済みだけを承認の古い順で返す（承認待ち・却下は返さない）", async () => {
    const r = await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`);
    expect(r.status).toBe(200);
    const d = r.json as PairResponse;
    expect(d.timings.map((t) => t.id)).toEqual(["devsample-t1", "devsample-t2", "devsample-t3", "devsample-t4"]);
    expect(d.timings.every((t) => !t.timingText.includes("表示されてはいけない"))).toBe(true);
    expect(d.timings.every((t) => t.shareCode && /^[a-z2-9]{6}$/.test(t.shareCode))).toBe(true);
    expect(d.timings.every((t) => t.uses === 0)).toBe(true);
  });

  it("組み合わせ：知らないキャラは 404", async () => {
    expect((await get(`/api/pairs/no-such-hero/${slugs[JEANNE]}`)).status).toBe(404);
  });
});

describe("HS タイムライン", () => {
  it("id は公開中のものだけ、承認の新しい順（同じ時刻は position の大きいほうが先）", async () => {
    const r = await get("/api/timeline");
    const d = r.json as TimelineResponse;
    expect(d.ids).toEqual(["devsample-t7", "devsample-t4", "devsample-t3", "devsample-t2", "devsample-t1"]);
    expect(d.items).toEqual([]); // n なしは中身を返さない
    for (const id of NOT_PUBLIC) expect(d.ids).not.toContain(id);
  });

  it("n 件の中身を、id と同じ順で返す（キャラの id つき）", async () => {
    const d = (await get("/api/timeline?n=3")).json as TimelineResponse;
    expect(d.items.map((x) => x.id)).toEqual(d.ids.slice(0, 3));
    const t7 = d.items[0];
    expect(t7.attackerId).toBe(ATARI);
    expect(t7.targetId).toBe("01JHEROES00000000000000010");
    expect(t7.videoUrl).toBe("/media/public/demo.mp4");
    expect(t7.reviewedAt).toBe("2026-10-05T09:00:00.000Z");
  });

  it("n は 0〜20 に収める（大きすぎ・負・数字でないもの）", async () => {
    expect(((await get("/api/timeline?n=999")).json as TimelineResponse).items).toHaveLength(5); // 全部で 5 件
    expect(((await get("/api/timeline?n=-5")).json as TimelineResponse).items).toHaveLength(0);
    expect(((await get("/api/timeline?n=abc")).json as TimelineResponse).items).toHaveLength(0);
  });

  it("おすすめ（order=random）：同じ顔ぶれを混ぜた並びで、先頭 n 件の中身もその順", async () => {
    const all = ((await get("/api/timeline")).json as TimelineResponse).ids;
    const orders: string[] = [];
    for (let i = 0; i < 8; i++) {
      const d = (await get("/api/timeline?n=3&order=random")).json as TimelineResponse;
      expect([...d.ids].sort()).toEqual([...all].sort());
      expect(d.items.map((x) => x.id)).toEqual(d.ids.slice(0, 3));
      orders.push(d.ids.join(","));
    }
    // 8 回とも同じ並びになることは、まずない（5 件なら 1/120 の 7 乗）
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it("続き（items）：頼んだ順のまま返す。重複・知らない id・公開していないもの・形のおかしい id は除く", async () => {
    const ids = ["devsample-t3", "devsample-t1", "devsample-t3", "nope", "devsample-t5", "bad id!", "devsample-t7"];
    const r = await get(`/api/timeline/items?ids=${encodeURIComponent(ids.join(","))}`);
    expect((r.json.items as TimelineItem[]).map((x) => x.id)).toEqual(["devsample-t3", "devsample-t1", "devsample-t7"]);
  });

  it("続き（items）：一度に 20 件まで、空なら空", async () => {
    const many = Array.from({ length: 25 }, (_, i) => (i === 24 ? "devsample-t1" : `x${i}`));
    expect((await get(`/api/timeline/items?ids=${many.join(",")}`)).json.items).toEqual([]); // 21 件目以降は見ない
    expect((await get("/api/timeline/items")).json.items).toEqual([]);
  });

  it("中身は組み合わせの API と同じ（投稿者・応援コード・共有コード）", async () => {
    const p = ((await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`)).json as PairResponse).timings.find((t) => t.id === "devsample-t1")!;
    const t = ((await get("/api/timeline/items?ids=devsample-t1")).json.items as TimelineItem[])[0];
    const { attackerId, targetId, ...rest } = t;
    expect(attackerId).toBe(ATARI);
    expect(targetId).toBe(JEANNE);
    expect(rest).toEqual(p);
  });
});

describe("👍 ボタン", () => {
  const client = "itest_client_0123456789";
  it("押す・もう一度押しても 1・取り消す", async () => {
    expect((await post("/api/timings/devsample-t2/use", { client, on: true })).json).toEqual({ uses: 1 });
    expect((await post("/api/timings/devsample-t2/use", { client, on: true })).json).toEqual({ uses: 1 });
    const t = ((await get("/api/timeline/items?ids=devsample-t2")).json.items as TimelineItem[])[0];
    expect(t.uses).toBe(1);
    expect((await post("/api/timings/devsample-t2/use", { client, on: false })).json).toEqual({ uses: 0 });
  });
  it("おかしな値は 400、公開していないものは 404", async () => {
    expect((await post("/api/timings/devsample-t2/use", { client: "short", on: true })).status).toBe(400);
    expect((await post("/api/timings/devsample-t2/use", { client, on: "yes" })).status).toBe(400);
    expect((await post("/api/timings/devsample-t5/use", { client, on: true })).status).toBe(404);
  });
});

describe("共有用の短いリンク", () => {
  it("/s/<コード> は詳細画面のそのタイミングへ", async () => {
    const t = ((await get("/api/timeline/items?ids=devsample-t4")).json.items as TimelineItem[])[0];
    const r = await get(`/s/${t.shareCode}`);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe(`/h/${slugs[ATARI]}/${slugs[JEANNE]}#t-devsample-t4`);
  });
  it("知らないコードはトップへ", async () => {
    const r = await get("/s/zzzzzz");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("/");
  });
});

describe("送られた JSON の検証（すべての受付で、読めない JSON は 400）", () => {
  const endpoints: [string, string][] = [
    ["POST", "/api/uploads"],
    ["POST", "/api/entries"],
    ["POST", "/api/contact"],
    ["POST", "/api/poster-changes"],
    ["POST", "/api/poster-changes/withdraw"],
    ["POST", "/api/timings/devsample-t1/owner"],
    ["POST", "/api/status/HS-SAMPL1/withdraw"],
    ["POST", "/api/admin/timings/devsample-t1/edit"],
    ["POST", "/api/admin/timings/devsample-t1/poster"],
    ["PUT", "/api/admin/settings"],
    ["POST", "/api/admin/heroes"],
    ["PATCH", `/api/admin/heroes/${ATARI}`],
    ["POST", `/api/admin/heroes/${ATARI}/move`],
    ["POST", "/api/admin/events"],
    ["POST", "/api/admin/events/featured"],
  ];
  for (const [m, p] of endpoints)
    it(`${m} ${p}`, async () => {
      const r = await req(m, p, undefined, "{not json");
      expect(r.status).toBe(400);
      expect(r.json.error).toBe("invalid_request");
    });
  it("取り下げ：正しい形でもキーが違えば 403", async () => {
    expect((await post("/api/status/HS-SAMPL1/withdraw", { deleteKey: "wrong" })).status).toBe(403);
  });
});

describe("管理：却下は本文なしでも受け付ける（理由なし）", () => {
  it("承認待ちの devsample-t8 を本文なしで却下 → 審査状況が却下に", async () => {
    const r = await req("POST", "/api/admin/timings/devsample-t8/reject");
    expect(r.status).toBe(200);
    const s = await get("/api/status/HS-SAMPL5");
    expect(s.json.timings[0].status).toBe("rejected");
    expect(s.json.timings[0].rejectReason).toBeNull();
  });
  it("もう一度却下すると 409（承認待ちではない）", async () => {
    expect((await req("POST", "/api/admin/timings/devsample-t8/reject")).status).toBe(409);
  });
});

describe("投稿 → 承認 → タイムライン → 非公開 → 公開に戻す（全体の流れ）", () => {
  const video = readFileSync(new URL("../../scripts/demo.mp4", import.meta.url));
  const text = `結合テスト ${Date.now()}`;
  let code = "";
  let deleteKey = "";
  let id = "";

  it("動画のアップロード（受付 → PUT）", async () => {
    const u = await post("/api/uploads", { files: [{ size: video.length, contentType: "video/mp4" }] });
    expect(u.status).toBe(200);
    const up = u.json.uploads[0];
    const put = await fetch(BASE + up.url, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: video });
    expect(put.status).toBe(200);
    const e = await post("/api/entries", {
      attackerId: ATARI,
      targetId: JEANNE,
      nickname: "@itest_user",
      timings: [{ attackType: "other", cueType: "motion", timingText: text, note: "結合テストの備考", videoKey: up.videoKey }],
      uploadTicket: u.json.ticket,
    });
    expect(e.status).toBe(200);
    expect(e.json.code).toMatch(/^HS-[A-Z0-9]{6}$/);
    ({ code, deleteKey } = e.json);
  });

  it("承認待ちのあいだは、タイムラインにも組み合わせにも出ない", async () => {
    const s = await get(`/api/status/${code}`);
    expect(s.json.timings[0].status).toBe("pending");
    id = s.json.timings[0].id;
    expect(((await get("/api/timeline")).json as TimelineResponse).ids).not.toContain(id);
    expect(((await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`)).json as PairResponse).timings.map((t) => t.id)).not.toContain(id);
  });

  it("管理画面の承認待ちに出る", async () => {
    const p = await get("/api/admin/pending");
    expect(p.status).toBe(200);
    const ids = p.json.groups.flatMap((g: { timings: { id: string }[] }) => g.timings.map((t) => t.id));
    expect(ids).toContain(id);
  });

  it("本文なしで承認（編集なし）→ タイムラインの新着の先頭に、組み合わせのいちばん後ろに", async () => {
    const a = await req("POST", `/api/admin/timings/${id}/approve`);
    expect(a.status).toBe(200);
    expect(a.json.ok).toBe(true);
    expect(a.json.shareCode).toMatch(/^[a-z2-9]{6}$/);
    const tl = (await get("/api/timeline?n=1")).json as TimelineResponse;
    expect(tl.ids[0]).toBe(id);
    expect(tl.items[0].timingText).toBe(text);
    expect(tl.items[0].nickname).toBe("itest_user");
    expect(tl.items[0].videoUrl).toMatch(/^\/media\/public\//);
    const pair = (await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`)).json as PairResponse;
    expect(pair.timings.at(-1)!.id).toBe(id);
    const v = await fetch(BASE + tl.items[0].videoUrl);
    expect(v.status).toBe(200);
    expect(Buffer.from(await v.arrayBuffer()).equals(video)).toBe(true);
  });

  it("承認後は取り下げできない（承認待ちだけ）", async () => {
    const w = await post(`/api/status/${code}/withdraw`, { deleteKey });
    expect([200, 409]).toContain(w.status);
    expect((await get(`/api/status/${code}`)).json.timings[0].status).toBe("approved");
  });

  it("非公開にする → タイムライン・続き・組み合わせから消え、動画も公開の URL では見えない", async () => {
    const before = ((await get(`/api/timeline/items?ids=${id}`)).json.items as TimelineItem[])[0].videoUrl;
    const h = await post(`/api/admin/timings/${id}/hide`);
    expect(h.status).toBe(200);
    expect(((await get("/api/timeline")).json as TimelineResponse).ids).not.toContain(id);
    expect((await get(`/api/timeline/items?ids=${id}`)).json.items).toEqual([]);
    expect(((await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`)).json as PairResponse).timings.map((t) => t.id)).not.toContain(id);
    expect((await get(`/api/status/${code}`)).json.timings[0].status).toBe("hidden");
    expect((await fetch(BASE + before)).status).toBe(404);
    expect((await post(`/api/timings/${id}/use`, { client: "itest_client_0123456789", on: true })).status).toBe(404);
  });

  it("もう一度「非公開にする」は何もしない（ok）", async () => {
    const h = await post(`/api/admin/timings/${id}/hide`);
    expect(h.status).toBe(200);
    expect(h.json).toEqual({ ok: true });
  });

  it("公開に戻す → 元どおり（動画も見える）", async () => {
    const u = await post(`/api/admin/timings/${id}/unhide`);
    expect(u.status).toBe(200);
    const tl = (await get("/api/timeline?n=1")).json as TimelineResponse;
    expect(tl.ids[0]).toBe(id);
    expect((await fetch(BASE + tl.items[0].videoUrl)).status).toBe(200);
    expect((await get(`/api/status/${code}`)).json.timings[0].status).toBe("approved");
    // もう一度「公開に戻す」は何もしない
    expect((await post(`/api/admin/timings/${id}/unhide`)).json).toEqual({ ok: true });
  });

  it("管理：内容を直すと、タイムラインにもすぐ出る", async () => {
    const e = await post(`/api/admin/timings/${id}/edit`, { attackType: "other", cueType: "voice", timingText: text + "（修正）", note: null });
    expect(e.status).toBe(200);
    const t = ((await get(`/api/timeline/items?ids=${id}`)).json.items as TimelineItem[])[0];
    expect(t.timingText).toBe(text + "（修正）");
    expect(t.cueType).toBe("voice");
    expect(t.note).toBeNull();
  });

  it("知らないタイミングの非公開・公開に戻すは 404", async () => {
    expect((await post("/api/admin/timings/nope/hide")).status).toBe(404);
    expect((await post("/api/admin/timings/nope/unhide")).status).toBe(404);
  });
});

describe("管理：設定の保存と読み込み", () => {
  it("保存した値が読み込める（元に戻す）", async () => {
    const before = (await get("/api/admin/settings")).json;
    const s = await req("PUT", "/api/admin/settings", { operator_name: "結合テスト", operator_x: "@itest_x" });
    expect(s.status).toBe(200);
    const after = (await get("/api/admin/settings")).json;
    expect(after.operator_name).toBe("結合テスト");
    expect(after.operator_x).toBe("itest_x"); // 先頭の @ は外す
    expect((await req("PUT", "/api/admin/settings", { operator_name: before.operator_name, operator_x: before.operator_x })).status).toBe(200);
    expect((await get("/api/admin/settings")).json.operator_name).toBe(before.operator_name);
  });
  it("形のおかしい値は 400", async () => {
    expect((await req("PUT", "/api/admin/settings", { operator_name: "x".repeat(41) })).status).toBe(400);
  });
});

describe("お金のイベント（お年玉チャレンジなど。docs/DECISIONS.md CD）", () => {
  const day = (n: number) => new Date(Date.now() + 9 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
  let evId = "";
  it("1件の金額・上限つきで追加 → 管理の一覧とトップに金額の設定が出る", async () => {
    const r = await post("/api/admin/events", { name: "結合テストのお年玉", startsOn: day(-1), endsOn: day(5), goal: null, badgeName: null, tierLow: null, tierMid: null, tierHigh: null, rewardYen: 10, rewardCapUser: 1000, rewardCapTotal: 30000 });
    expect(r.status).toBe(200);
    const ev = (r.json.events as EventInfo[]).find((e) => e.name === "結合テストのお年玉")!;
    evId = ev.id;
    expect(ev.reward).toEqual({ perTiming: 10, capUser: 1000, capTotal: 30000 });
    const b = await get("/api/bootstrap");
    expect(b.json.event.reward).toEqual({ perTiming: 10, capUser: 1000, capTotal: 30000 });
    expect(typeof b.json.event.paid).toBe("number");
    expect(b.json.event.paid).toBeLessThanOrEqual(30000);
  });
  it("送金リスト：誰に何円か（合計は配った金額と同じ。docs/DECISIONS.md CF）", async () => {
    const r = await get(`/api/admin/events/${evId}/reward`);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.json.rows)).toBe(true);
    expect(r.json.rows.reduce((n: number, x: { yen: number }) => n + x.yen, 0)).toBe(r.json.paid);
    expect(r.json.people).toBe(r.json.rows.length);
    for (const x of r.json.rows) expect(x.yen).toBeLessThanOrEqual(1000);
    expect((await get("/api/admin/events/nope/reward")).status).toBe(404);
  });
  it("1件の金額を空にすると、ふつうのイベントに戻る（上限も消える）", async () => {
    const r = await req("PUT", `/api/admin/events/${evId}`, { name: "結合テストのお年玉", startsOn: day(-1), endsOn: day(5), goal: null, badgeName: null, tierLow: null, tierMid: null, tierHigh: null, rewardYen: null, rewardCapUser: 1000, rewardCapTotal: 30000 });
    expect(r.status).toBe(200);
    expect((r.json.events as EventInfo[]).find((e) => e.id === evId)!.reward).toBeNull();
  });
  it("終わったお金のイベントのバッジは、1人の上限まで行った人だけ（docs/DECISIONS.md CG）", async () => {
    const r = await post("/api/admin/events", { name: "結合テストの上限バッジ", startsOn: day(-400), endsOn: day(-1), goal: null, badgeName: "テストチャレンジャー", tierLow: 1, tierMid: null, tierHigh: null, rewardYen: 10, rewardCapUser: 10, rewardCapTotal: null });
    const ev = (r.json.events as EventInfo[]).find((e) => e.name === "結合テストの上限バッジ")!;
    const pay = await get(`/api/admin/events/${ev.id}/reward`);
    const f = await post(`/api/admin/events/${ev.id}/finalize`, {});
    expect(f.status).toBe(200);
    const done = (f.json.events as (EventInfo & { badgeCount: number })[]).find((e) => e.id === ev.id)!;
    expect(done.badgeCount).toBe(pay.json.rows.filter((x: { yen: number }) => x.yen >= 10).length);
    const top = pay.json.rows.find((x: { yen: number }) => x.yen >= 10);
    if (top) {
      const u = await get(`/api/users/${top.xId}`);
      expect(u.json.eventBadges.some((x: { label: string; kind: string }) => x.kind === "cap" && x.label === "テストチャレンジャー")).toBe(true);
    }
    await req("DELETE", `/api/admin/events/${ev.id}`);
  });
  it("お金のイベントでなければ送金リストは 409", async () => {
    expect((await get(`/api/admin/events/${evId}/reward`)).status).toBe(409);
  });
  it("金額が 0 や小数は受け付けない", async () => {
    const r = await post("/api/admin/events", { name: "x", startsOn: day(0), endsOn: day(1), rewardYen: 0 });
    expect(r.status).toBe(400);
    const r2 = await post("/api/admin/events", { name: "x", startsOn: day(0), endsOn: day(1), rewardYen: 10.5 });
    expect(r2.status).toBe(400);
  });
  it("開始の時刻より前はトップに出ない・詳しい内容の画像を保存できる（docs/DECISIONS.md CE）", async () => {
    const r = await req("PUT", `/api/admin/events/${evId}`, { name: "結合テストのお年玉", startsOn: day(0), endsOn: day(5), rewardYen: 10, startsTime: "23:59", detailImage: "/events/otoshidama-2027.jpg" });
    expect(r.status).toBe(200);
    const e = (r.json.events as EventInfo[]).find((x) => x.id === evId)!;
    expect(e.startsTime).toBe("23:59");
    expect(e.detailImage).toBe("/events/otoshidama-2027.jpg");
    const b = await get("/api/bootstrap");
    expect(b.json.event?.id).not.toBe(evId);
    const r2 = await req("PUT", `/api/admin/events/${evId}`, { name: "結合テストのお年玉", startsOn: day(0), endsOn: day(5), rewardYen: 10, startsTime: "00:00", detailImage: "/events/otoshidama-2027.jpg" });
    expect(r2.status).toBe(200);
    expect((await get("/api/bootstrap")).json.event?.detailImage).toBe("/events/otoshidama-2027.jpg");
    expect((await req("PUT", `/api/admin/events/${evId}`, { name: "x", startsOn: day(0), endsOn: day(5), detailImage: "javascript:x" })).status).toBe(400);
    expect((await req("PUT", `/api/admin/events/${evId}`, { name: "x", startsOn: day(0), endsOn: day(5), startsTime: "25:00" })).status).toBe(400);
  });
  it("後片付け", async () => {
    expect((await req("DELETE", `/api/admin/events/${evId}`)).status).toBe(200);
  });
});
