-- Orbhoarder problem reports (22 Dec 2026). Automatic crash / code error reports from players
-- who turned them on (Settings → Path of Building), already scrubbed on their PC: no home
-- folder, no tokens, no log lines. One row per problem (key = hash of where it happened);
-- repeats only bump the count. Rows go after 30 days. Read them in Cloudflare's D1 console:
--   SELECT key, count, players, version, last, title FROM reports ORDER BY last DESC;

CREATE TABLE IF NOT EXISTS reports (
  key TEXT PRIMARY KEY,             -- 12 hex characters, made on the player's PC
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  version TEXT NOT NULL,            -- Orbhoarder version of the latest report
  count INTEGER NOT NULL DEFAULT 1,
  players INTEGER NOT NULL DEFAULT 1,
  first INTEGER NOT NULL,           -- unix seconds
  last INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_last ON reports (last);

-- who already counted for a problem (opaque account id, never a Discord id), and the daily cap
CREATE TABLE IF NOT EXISTS report_seen (
  key TEXT NOT NULL,
  account TEXT NOT NULL,
  PRIMARY KEY (key, account)
);
CREATE TABLE IF NOT EXISTS report_limits (
  account TEXT NOT NULL,
  day INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account, day)
);
