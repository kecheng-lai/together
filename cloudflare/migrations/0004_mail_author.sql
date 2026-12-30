-- No backfill: an old lamp cannot be claimed by supplying its public ID.
ALTER TABLE lamps ADD COLUMN author TEXT;
