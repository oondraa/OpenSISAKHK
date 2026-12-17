-- Usage per student for the admin panel (src/worker/admin.ts): which days they opened the app, how often, which
-- screens, on what. Said in Nastavení → Soukromí. Names stay in `users`, as before; nothing here is from SIS.
ALTER TABLE users ADD COLUMN logins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_login INTEGER;
ALTER TABLE users ADD COLUMN app_version TEXT;
ALTER TABLE users ADD COLUMN platform TEXT; -- ios-pwa | android-pwa | android-app | desktop | web
ALTER TABLE users ADD COLUMN country TEXT;  -- from Cloudflare, two letters

-- One row per student per day (Prague date): app opens and screen visits, e.g. {"timetable":4,"grades":1}.
CREATE TABLE activity_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  screens TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (user_id, day)
);
CREATE INDEX activity_days_day ON activity_days(day);

-- Every admin sign-in attempt, kept 90 days: who tried to get in, from where.
CREATE TABLE admin_log (
  at INTEGER NOT NULL,
  ip TEXT,
  ok INTEGER NOT NULL
);
