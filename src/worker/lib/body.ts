import type { Context } from "hono";
import type { z } from "zod";

/**
 * 送られた JSON をスキーマで確かめる（JSON として読めないときは empty を確かめる）。
 * 空の本文を「何も指定なし」として受け付けたい API は empty に {} を渡す
 */
export async function parseBody<S extends z.ZodType>(c: Context, schema: S, empty: unknown = null) {
  return schema.safeParse(await c.req.json().catch(() => empty));
}
