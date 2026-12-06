-- 「使った」ボタン（docs/DECISIONS.md BZ）
-- 1 つのタイミングに、1 つのブラウザ（client_id：ブラウザに保存したランダムな ID）から 1 回だけ
CREATE TABLE timing_uses (
  timing_id  TEXT NOT NULL REFERENCES timings(id) ON DELETE CASCADE,
  client_id  TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (timing_id, client_id)
);
