-- Orbhoarder private sync (v2). Everything here is either an opaque id, a number, or
-- ciphertext made on the player's PC. No Discord id, username or build text is stored.

-- One row per player. id = HMAC(ORB_ACCOUNT_SECRET, Discord id), never the Discord id itself.
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  share_code TEXT UNIQUE,          -- what a player gives a friend so the friend can ask for access
  public_key TEXT,                 -- X25519 public key (base64url), for sealing keys and notes to them
  key_version INTEGER NOT NULL DEFAULT 0,
  backup BLOB,                     -- their keys, encrypted with their recovery code (we can't open it)
  bytes INTEGER NOT NULL DEFAULT 0,
  objects INTEGER NOT NULL DEFAULT 0,
  day INTEGER NOT NULL DEFAULT 0,  -- day number for the daily counters below
  day_writes INTEGER NOT NULL DEFAULT 0,
  day_requests INTEGER NOT NULL DEFAULT 0,
  last_seen INTEGER NOT NULL DEFAULT 0  -- day number only, so old accounts can be cleaned up
);

-- Encrypted files. id = HMAC of the file name with a key only the owner holds.
CREATE TABLE IF NOT EXISTS objects (
  account TEXT NOT NULL,
  id TEXT NOT NULL,
  rev INTEGER NOT NULL,
  ver TEXT NOT NULL,                -- random per write; names this write's chunks
  key_version INTEGER NOT NULL,
  size INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  meta BLOB NOT NULL,               -- encrypted { path, sha, size }
  updated INTEGER NOT NULL,
  PRIMARY KEY (account, id)
);

CREATE TABLE IF NOT EXISTS chunks (
  account TEXT NOT NULL,
  id TEXT NOT NULL,
  ver TEXT NOT NULL,
  n INTEGER NOT NULL,
  data BLOB NOT NULL,               -- up to 900 kB of ciphertext (D1 rows max 2 MB)
  PRIMARY KEY (account, id, ver, n)
);

-- "Can I see your builds?" The note (their chosen name and message) is sealed to the owner.
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  requester TEXT NOT NULL,
  requester_key TEXT NOT NULL,
  note BLOB,
  created INTEGER NOT NULL,
  UNIQUE (owner, requester)
);
CREATE INDEX IF NOT EXISTS requests_requester ON requests (requester);

-- Approved access: the owner's file key, sealed to the grantee's public key.
CREATE TABLE IF NOT EXISTS grants (
  owner TEXT NOT NULL,
  grantee TEXT NOT NULL,
  key_version INTEGER NOT NULL,
  wrapped BLOB NOT NULL,
  label BLOB,                       -- owner's own note on who this is, sealed to the owner
  created INTEGER NOT NULL,
  PRIMARY KEY (owner, grantee)
);
CREATE INDEX IF NOT EXISTS grants_grantee ON grants (grantee);

-- Friends' trade board. Listings are meant to be read by every signed-in player, so they are
-- not encrypted; the author is the opaque account id plus a name the player picks per post.
CREATE TABLE IF NOT EXISTS board (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent INTEGER,                   -- NULL for a listing, the listing id for a comment
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  title TEXT,
  body TEXT NOT NULL,
  open INTEGER NOT NULL DEFAULT 1,
  reason TEXT,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS board_open ON board (parent, open, updated);
