-- A single revision row lets every Worker isolate notice writes and moderation
-- changes made by other isolates. Triggers update it in the same transaction
-- as the lamp change, including changes made from the D1 console.
CREATE TABLE IF NOT EXISTS feed_meta(
  id INTEGER PRIMARY KEY CHECK (id=1),
  version INTEGER NOT NULL
);
INSERT OR IGNORE INTO feed_meta(id,version) VALUES(1,1);

CREATE TRIGGER IF NOT EXISTS lamps_feed_insert AFTER INSERT ON lamps BEGIN
  UPDATE feed_meta SET version=version+1 WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS lamps_feed_update AFTER UPDATE ON lamps BEGIN
  UPDATE feed_meta SET version=version+1 WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS lamps_feed_delete AFTER DELETE ON lamps BEGIN
  UPDATE feed_meta SET version=version+1 WHERE id=1;
END;

-- Story lookups filter both reviewed and a non-empty activity.
CREATE INDEX IF NOT EXISTS published_story
  ON lamps(seq) WHERE reviewed=1 AND activity<>'';
