-- Orbhoarder drop posts (30 Dec 2026, idea A4): a player who turned on Share valuable finds
-- (off by default) presses Share to #drops on a price check. Only the item's name (checked
-- against poe.ninja by the posting workflow, so no free text reaches Discord), a value band,
-- the game, the league and an optional "post as" name are kept, with the opaque account id.
-- Same daily limit and 30-day keep as milestones; "Remove my posts" takes these down too.
CREATE TABLE IF NOT EXISTS drops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account TEXT NOT NULL,            -- opaque a_... id (never a Discord id)
  item TEXT NOT NULL,               -- item name as the price check read it
  band TEXT NOT NULL,               -- 1-5 | 5-20 | 20-100 | 100+ (divine)
  game TEXT NOT NULL,               -- poe1 | poe2
  league TEXT NOT NULL,
  name TEXT,                        -- the name the player chose to post as (optional)
  status TEXT NOT NULL,             -- queued | posted | remove
  msg_id TEXT,                      -- Discord message id once posted
  at INTEGER NOT NULL               -- unix seconds
);
CREATE INDEX IF NOT EXISTS drops_status ON drops (status);
