-- Orbhoarder milestones (30 Dec 2026): opt-in milestone posts in the Orbhoarder Discord server.
-- A signed-in player who turned milestone posts on (off by default, Settings → Milestones and
-- Discord) queues one here; the Discord posts workflow posts the queue in #milestones about once
-- an hour and keeps the message id so "Remove my posts" can take it down. No Discord id is
-- stored, except for a player who types /claim in Discord to get a milestone role: then only
-- until the role is given (an hour or so), then it is cleared. A queued row that never went out goes
-- after 30 days; a posted row stays while its post is up, with name and class cleared after 30 days.
CREATE TABLE IF NOT EXISTS milestones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account TEXT NOT NULL,            -- opaque a_... id (never a Discord id)
  mkey TEXT NOT NULL,               -- milestone key from the allowlist (worker/src/v2/milestones.js)
  game TEXT NOT NULL,               -- poe1 | poe2
  league TEXT NOT NULL,
  cls TEXT,                         -- class, only if the player ticked "show my class"
  name TEXT,                        -- the name the player chose to post as (optional)
  status TEXT NOT NULL,             -- queued | posted | remove
  msg_id TEXT,                      -- Discord message id once posted
  claim_hash TEXT,                  -- SHA-256 of the one-time role claim code, if asked for
  claim_user TEXT,                  -- Discord user id from /claim, cleared once the role is given
  at INTEGER NOT NULL,              -- unix seconds
  UNIQUE (account, mkey, game, league)
);
CREATE INDEX IF NOT EXISTS milestones_status ON milestones (status);
CREATE TABLE IF NOT EXISTS milestone_limits (account TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (account, day));
