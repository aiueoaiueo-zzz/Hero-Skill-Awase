import { defineConfig } from "vitest/config";

// 結合テスト用：ローカルで動かした Worker（wrangler dev）に HTTP でつないで確かめる。
// 使い方は tests/integration/README.md
export default defineConfig({
  test: { include: ["tests/integration/**/*.test.ts"], environment: "node", testTimeout: 30000, fileParallelism: false, sequence: { concurrent: false } },
});
