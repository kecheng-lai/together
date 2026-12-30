CREATE INDEX IF NOT EXISTS lamp_author ON lamps(author,at);
CREATE TABLE IF NOT EXISTS messages(
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL,
  nonce TEXT NOT NULL,
  parent TEXT,
  private INTEGER NOT NULL CHECK(private IN (0,1)),
  body TEXT NOT NULL,
  label TEXT, lon REAL, lat REAL,
  at INTEGER NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0,
  seen INTEGER NOT NULL DEFAULT 0,
  UNIQUE(author,nonce),
  CHECK(parent IS NOT NULL OR (private=0 AND label IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS message_author ON messages(author,at);
CREATE INDEX IF NOT EXISTS message_thread ON messages(parent,approved,at);
CREATE TABLE IF NOT EXISTS mail_reports(
  id TEXT NOT NULL, reporter TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(id,reporter)
);
-- Each independently moderated city field has its own discussion.
CREATE VIEW IF NOT EXISTS mail_roots AS
  SELECT id,author,body,label,lon,lat,at,approved FROM messages
    WHERE parent IS NULL AND private=0 AND body<>''
  UNION ALL
  SELECT 'w:'||id,author,wish,city,lon,lat,at,approved FROM lamps WHERE wish<>''
  UNION ALL
  SELECT 's:'||id,author,activity,city,lon,lat,at,reviewed FROM lamps WHERE activity<>'';
