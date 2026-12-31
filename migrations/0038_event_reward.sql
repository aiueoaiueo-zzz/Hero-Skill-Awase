-- お金のイベント（お年玉チャレンジなど。docs/DECISIONS.md CD）
-- reward_yen：イベント期間中に承認された合わせ 1 件の金額（円）。空なら今までどおりポイントのイベント
-- reward_cap_user：1 人がもらえる上限（円）／reward_cap_total：イベント全体の上限（円）。どちらも空なら上限なし
ALTER TABLE events ADD COLUMN reward_yen INTEGER CHECK (reward_yen IS NULL OR reward_yen BETWEEN 1 AND 100000);
ALTER TABLE events ADD COLUMN reward_cap_user INTEGER CHECK (reward_cap_user IS NULL OR reward_cap_user BETWEEN 1 AND 10000000);
ALTER TABLE events ADD COLUMN reward_cap_total INTEGER CHECK (reward_cap_total IS NULL OR reward_cap_total BETWEEN 1 AND 100000000);
