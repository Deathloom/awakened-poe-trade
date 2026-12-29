-- Orbhoarder Discord bot (29 Dec 2026): one row per slow command (/price), so a failure can be
-- seen without request logs. No Discord ids, names or what was typed: only the command, the
-- game, how far it got and the HTTP status codes. Rows go after 7 days. Read them in the D1
-- console: SELECT * FROM bot_log ORDER BY at DESC LIMIT 20;
CREATE TABLE IF NOT EXISTS bot_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,               -- unix seconds
  cmd TEXT NOT NULL,
  game TEXT NOT NULL,
  outcome TEXT NOT NULL,             -- ok, no-match, no-league, ninja-failed, reply-failed
  detail TEXT NOT NULL               -- e.g. "lists 23/23, items 4, reply 200, 310 ms"
);
CREATE INDEX IF NOT EXISTS bot_log_at ON bot_log (at);
