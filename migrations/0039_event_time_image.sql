-- イベントの開始の時刻と、詳しい内容の画像（docs/DECISIONS.md CE）
-- starts_time：開始日の何時から（日本時間の HH:MM）。空なら 0 時から
-- detail_image：トップのイベントの枠を押したときに見せる画像（/events/… のパス、または https の URL。空なら押せない）
ALTER TABLE events ADD COLUMN starts_time TEXT CHECK (starts_time IS NULL OR starts_time GLOB '[0-2][0-9]:[0-5][0-9]');
ALTER TABLE events ADD COLUMN detail_image TEXT CHECK (detail_image IS NULL OR length(detail_image) <= 300);
