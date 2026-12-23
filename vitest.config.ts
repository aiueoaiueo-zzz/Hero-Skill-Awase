import { defineConfig } from "vitest/config";

// 単体テスト用（Cloudflare プラグインは読み込まない）。
// 結合テスト（tests/integration）はローカルの Worker が必要なので、ここでは流さない（npm run test:integration）
export default defineConfig({ test: { include: ["tests/**/*.test.ts"], exclude: ["tests/integration/**", "node_modules/**"], environment: "node" } });
