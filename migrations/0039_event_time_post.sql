-- イベントの開始の時刻と、詳しく見るための X のポスト（docs/DECISIONS.md CE）
-- starts_time：開始日の何時から（日本時間の HH:MM）。空なら 0 時から
-- post_url：トップのイベントの枠を押したときに埋め込んで見せる X のポストの URL（空なら押せない）
ALTER TABLE events ADD COLUMN starts_time TEXT CHECK (starts_time IS NULL OR starts_time GLOB '[0-2][0-9]:[0-5][0-9]');
ALTER TABLE events ADD COLUMN post_url TEXT CHECK (post_url IS NULL OR length(post_url) <= 200);
