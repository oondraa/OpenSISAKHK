-- Kámoši notifications: the other schools' classes a student asked to be told about (Friends.tsx, the bell). Only
-- classes with the notification switched on are here; the plain followed list stays on the device.
CREATE TABLE friend_follows (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school TEXT NOT NULL,            -- OpenŠtudent school id
  cls TEXT NOT NULL,
  groups TEXT NOT NULL DEFAULT '', -- comma list, '' = the whole class
  label TEXT NOT NULL,             -- "ZŠ Sever · 9.C", the notification's title
  created INTEGER NOT NULL,
  PRIMARY KEY (user_id, school, cls)
);
CREATE INDEX friend_follows_class ON friend_follows (school, cls, groups);

-- What scripts/friends-watch.ts last saw of a followed class, shared by everyone following it: short hashes per
-- date and lesson start, like watchers.seen.t. And OpenŠtudent's per-school version hash, so a class is only
-- fetched again when its school's timetable actually changed.
CREATE TABLE friend_seen (
  school TEXT NOT NULL,
  cls TEXT NOT NULL,
  groups TEXT NOT NULL,
  seen TEXT NOT NULL,              -- JSON {date: {start: hash}}
  checked INTEGER NOT NULL,
  PRIMARY KEY (school, cls, groups)
);
CREATE TABLE friend_versions (
  school TEXT PRIMARY KEY,
  hash TEXT NOT NULL
);
