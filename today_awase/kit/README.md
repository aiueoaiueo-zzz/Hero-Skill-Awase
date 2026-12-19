# ヒロアプ「今日の合わせ紹介」3案キット

12/18 の作り方（Claude Code「SPEC.md 実装プロジェクト」）をもとに、毎日 3 案を作るためのもの。
見た目のテンプレートは GitHub `aiueoaiueo-zzz/Hero-Skill-Awase` の `promo-assets` ブランチ `today_awase/`（parts と templates）を使う。

## 中身
- `daily.py` … 候補選び → data.js → card.html 撮影（templates/shot.cjs）→ 動画 → ツイート文
- `render_tw.sh` … X 用 4:5（1080×1350, 30fps, H.264＋AAC）動画の書き出し。元の render.sh はスクラッチにしかなかったので作り直したもの

## 動く条件
- `hs-awase.cmps.workers.dev` に届くネットワーク（Claude Code の環境「Hero-Skill-Awase」は許可済み）
- Playwright の Chromium（`npx playwright install chromium`）、ffmpeg、Python3 + Pillow
- このフォルダで `npm i playwright @fontsource/dela-gothic-one @fontsource/chakra-petch @fontsource/zen-kaku-gothic-new`

## 手順
```
git clone --depth 1 --filter=blob:none --sparse -b promo-assets https://github.com/aiueoaiueo-zzz/hero-skill-awase promo
git -C promo sparse-checkout set today_awase
python3 -I daily.py --templates promo/today_awase --out ./out
```
出力：`out/<日付>/案1〜3_<攻撃側>→<相手>.mp4`、`案N_確認.jpg`、`tweets.md`（ツイート文 3 本）、`candidates.json`

## 選び方
1. これまで紹介した組み合わせ（promo-assets の data_*.js）と `--used` の JSON は除く
2. 動画のある承認済みの合わせから、ランダムに 3 つ（ぬさんの指定、12/20）
3. 3 案に出てくるキャラ（攻撃側・相手）はなるべく全部別にする。足りなければ攻撃側だけ別、それでも足りなければ組み合わせが別ならよい
4. 乱数の種は日付（`--seed` で変えられる）

## ツイート文の型（12/18 と同じ）
```
🎯今日の合わせ紹介
{攻撃側}（{攻撃方法}） →{相手}

合わせ方は動画でチェック👀🔊

投稿者：{投稿者}
応援コード：{応援コード}

ほかの組み合わせもヒロアプで👇
hs-awase.cmps.workers.dev/s/{共有コード}

#ヒロアプ #HS合わせ #コンパス
```

## まだ確かめていないこと
- 実データと Playwright での通し実行（この環境ではサイトにもブラウザのダウンロード元にも届かなかった）。
  ffmpeg の合成と候補選びは、ダミーのデータと動画で動くことを確認済み
- 動画は枠いっぱいに拡大して上下を切る（cover）。元の render.sh の詰め方と違う可能性あり
- Shorts（9:16＋エンドカード）は作らない。必要なら templates の boxes.html / compose.py / endcard.html を足す

## 12/20 に直したこと
- 動画の収め方を 12/18 の render.sh と同じにした（切らずに全体を枠に収め、すき間はぼかして少し暗くした同じ動画で埋める。crf 19）
- data.js の 3 行目以降（boxes 関数）は一番新しい data_YYYYMMDD.js から取るようにした（templates/data.js は古い版だった）
- templates/common.css：キャラ名を折り返さない（「ジョーカー」が「ジョーカ／ー」になっていた）
- 目印がボイス以外で長い文は自動で改行しないので、案N_確認.jpg ではみ出していたら work/candN/data.js の tx に `<br>` を入れて
  `node shot.cjs`（work/candN で）→ `bash render_tw.sh work/candN 案N_….mp4` で作り直す
