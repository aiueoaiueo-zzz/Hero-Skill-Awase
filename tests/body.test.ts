import type { Context } from "hono";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseBody } from "../src/worker/lib/body";

/** c.req.json() だけを持つ、テスト用の Context */
const ctx = (json: () => Promise<unknown>) => ({ req: { json } }) as unknown as Context;
const ok = (v: unknown) => ctx(async () => v);
const broken = ctx(async () => {
  throw new SyntaxError("Unexpected token");
});

const schema = z.object({ reason: z.string().optional() });

describe("送られた JSON の検証（parseBody）", () => {
  it("正しい JSON はスキーマを通した値を返す", async () => {
    const r = await parseBody(ok({ reason: "重複" }), schema);
    expect(r.success).toBe(true);
    expect(r.success && r.data).toEqual({ reason: "重複" });
  });
  it("スキーマに合わない JSON は失敗", async () => {
    const r = await parseBody(ok({ reason: 1 }), schema);
    expect(r.success).toBe(false);
  });
  it("JSON として読めないときは、既定では null を確かめる（オブジェクトのスキーマでは失敗）", async () => {
    const r = await parseBody(broken, schema);
    expect(r.success).toBe(false);
  });
  it("empty に {} を渡すと、本文なしを「何も指定なし」として受け付ける", async () => {
    const r = await parseBody(broken, schema, {});
    expect(r.success).toBe(true);
    expect(r.success && r.data).toEqual({});
  });
  it("empty を渡しても、読めた JSON はそのまま確かめる", async () => {
    const r = await parseBody(ok({ reason: 1 }), schema, {});
    expect(r.success).toBe(false);
  });
});
