CREATE TABLE IF NOT EXISTS presence (
  nonce TEXT PRIMARY KEY,
  place TEXT,
  lat REAL,
  lon REAL,
  visible INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS presence_expiry ON presence(expires);
