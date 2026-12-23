import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PairResponse, PublicTiming } from "../../src/shared/types";

const BASE = (process.env.IT_BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("結合テストはデータを書き換えるので、ローカルの Worker にだけつなぐ");

// サンプルデータ（scripts/dev-sample.sql）
const ATARI = "01JHEROES00000000000000001";
const JEANNE = "01JHEROES00000000000000006";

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
/** アタリ → ジャンヌの公開中のタイミング（承認の古い順） */
const pairTimings = async () => ((await get(`/api/pairs/${slugs[ATARI]}/${slugs[JEANNE]}`)).json as PairResponse).timings;
const pairTiming = async (id: string): Promise<PublicTiming | undefined> => (await pairTimings()).find((t) => t.id === id);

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

  it("HS タイムラインの API はまだ無い（金曜に出す機能）", async () => {
    expect((await get("/api/timeline")).status).toBe(404);
  });
});

describe("👍 ボタン", () => {
  const client = "itest_client_0123456789";
  it("押す・もう一度押しても 1・取り消す", async () => {
    expect((await post("/api/timings/devsample-t2/use", { client, on: true })).json).toEqual({ uses: 1 });
    expect((await post("/api/timings/devsample-t2/use", { client, on: true })).json).toEqual({ uses: 1 });
    expect((await pairTiming("devsample-t2"))!.uses).toBe(1);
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
    const t = (await pairTiming("devsample-t4"))!;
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

describe("投稿 → 承認 → 非公開 → 公開に戻す（全体の流れ）", () => {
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

  it("承認待ちのあいだは、組み合わせに出ない", async () => {
    const s = await get(`/api/status/${code}`);
    expect(s.json.timings[0].status).toBe("pending");
    id = s.json.timings[0].id;
    expect((await pairTimings()).map((t) => t.id)).not.toContain(id);
  });

  it("管理画面の承認待ちに出る", async () => {
    const p = await get("/api/admin/pending");
    expect(p.status).toBe(200);
    const ids = p.json.groups.flatMap((g: { timings: { id: string }[] }) => g.timings.map((t) => t.id));
    expect(ids).toContain(id);
  });

  it("本文なしで承認（編集なし）→ 組み合わせのいちばん後ろに", async () => {
    const a = await req("POST", `/api/admin/timings/${id}/approve`);
    expect(a.status).toBe(200);
    expect(a.json.ok).toBe(true);
    expect(a.json.shareCode).toMatch(/^[a-z2-9]{6}$/);
    const last = (await pairTimings()).at(-1)!;
    expect(last.id).toBe(id);
    expect(last.timingText).toBe(text);
    expect(last.nickname).toBe("itest_user");
    expect(last.shareCode).toBe(a.json.shareCode);
    expect(last.videoUrl).toMatch(/^\/media\/public\//);
    const v = await fetch(BASE + last.videoUrl);
    expect(v.status).toBe(200);
    expect(Buffer.from(await v.arrayBuffer()).equals(video)).toBe(true);
  });

  it("承認後は取り下げできない（承認待ちだけ）", async () => {
    const w = await post(`/api/status/${code}/withdraw`, { deleteKey });
    expect([200, 409]).toContain(w.status);
    expect((await get(`/api/status/${code}`)).json.timings[0].status).toBe("approved");
  });

  it("非公開にする → 組み合わせから消え、動画も公開の URL では見えない", async () => {
    const before = (await pairTiming(id))!.videoUrl;
    const h = await post(`/api/admin/timings/${id}/hide`);
    expect(h.status).toBe(200);
    expect((await pairTimings()).map((t) => t.id)).not.toContain(id);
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
    const t = (await pairTimings()).at(-1)!;
    expect(t.id).toBe(id);
    expect((await fetch(BASE + t.videoUrl)).status).toBe(200);
    expect((await get(`/api/status/${code}`)).json.timings[0].status).toBe("approved");
    // もう一度「公開に戻す」は何もしない
    expect((await post(`/api/admin/timings/${id}/unhide`)).json).toEqual({ ok: true });
  });

  it("管理：内容を直すと、組み合わせにもすぐ出る", async () => {
    const e = await post(`/api/admin/timings/${id}/edit`, { attackType: "other", cueType: "voice", timingText: text + "（修正）", note: null });
    expect(e.status).toBe(200);
    const t = (await pairTiming(id))!;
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
