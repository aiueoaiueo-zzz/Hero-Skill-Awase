# 総合テスト

ブラウザ（Playwright）で、利用者の操作どおりに画面を通して確かめる（メニュー・詳細・共有・試合モード・HSタイムライン・ランキングなど）。

```sh
# 一般向けの画面（確認用サイトなど。データは書き換えない）
node tests/e2e/system.cjs https://hs-awase-staging.cmps.workers.dev

# 管理画面も（ローカルの Worker だけ。tests/integration/README.md の 1.〜2. で起動しておく）
node tests/e2e/system.cjs http://127.0.0.1:8787 --admin
```

`--admin` のときは、イベントがなければテスト用のイベントを作り、公開中のタイミングを 1 件「非公開にする → 公開に戻す」する。
Playwright（`require("playwright")`）が使える環境で動かす。失敗が 1 件でもあれば終了コード 1。
