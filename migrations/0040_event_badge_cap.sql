-- お金のイベントのバッジ：1人の上限まで行った人に付ける「cap」を足す（docs/DECISIONS.md CG）
CREATE TABLE event_badges_new (
  event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  x_id       TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('rank1', 'rank2', 'rank3', 'high', 'mid', 'low', 'cap')),
  points     REAL NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (event_id, x_id, kind)
);
INSERT INTO event_badges_new (event_id, x_id, kind, points, created_at) SELECT event_id, x_id, kind, points, created_at FROM event_badges;
DROP TABLE event_badges;
ALTER TABLE event_badges_new RENAME TO event_badges;
CREATE INDEX idx_event_badges_x ON event_badges (x_id);
