# 結合テスト

ローカルで動かした Worker（一般向け・管理用の両方）に HTTP でつなぎ、API・D1・R2 を通して確かめる。
データを書き換える（投稿・承認・非公開など）ので、**ローカル専用**。本番・確認用サイトには向けない。

```sh
# 1. ローカルの D1・R2 を作り直してサンプルデータを入れる
P=.wrangler/it
rm -rf $P
npx wrangler d1 migrations apply DB --local --persist-to $P
npx wrangler d1 execute DB --local --persist-to $P --file=scripts/dev-sample.sql
npx wrangler r2 object put hs-awase-media/public/demo.mp4 --file=scripts/demo.mp4 --content-type=video/mp4 --local --persist-to $P

# 2. ビルドして、Worker を起動（別のターミナル）
#    wrangler dev はビルドした dist/ を動かすので、コードを変えたらビルドし直して起動し直す
npm run build
npx wrangler dev --local --persist-to $P --port 8787 --ip 127.0.0.1 --var APP_ROLE:all

# 3. テスト
npm run test:integration
```

テストは投稿・承認・却下をするので、もう一度流すときは 1. からやり直す（サンプルデータの状態を前提にしている）。

つなぐ先は `IT_BASE_URL`（既定は http://127.0.0.1:8787）。localhost のときだけ、管理 API と Turnstile の確認が省略される。
