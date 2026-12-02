# ヒロアプ 告知素材（promo-assets）

サイトのコードとは別の、告知画像・動画の素材置き場（このブランチはデプロイされない）。

- `art/` イラスト原本と透過素材（加工しない）
- `today_awase/parts/` 今日の合わせ紹介のパーツ（背景・タイトル等）
- `today_awase/templates/` 書き出し用の HTML・スクリプト
  - `card.html` … Twitter 版（4:5）／`boxes.html` + `compose.py` … Shorts 版（9:16）のパーツ
  - `endcard.html` + `cap_end.cjs` … Shorts のエンドカード
  - `data.js` … 1 本ぶんの中身（キャラ・タイミング・秒数）
  - フォントは `npm i @fontsource/dela-gothic-one @fontsource/chakra-petch @fontsource/zen-kaku-gothic-new`
- `outputs/日付/` 書き出した完成品
