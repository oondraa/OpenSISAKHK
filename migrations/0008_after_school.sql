-- "Kam po škole" (Kámoši): where a student says they're heading after school today, opt-in, one place per day.
-- Others only ever see how many are heading to each place, and only from a few people up; rows from earlier days are
-- deleted (src/worker/index.ts, /after-school).
CREATE TABLE after_school (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,              -- YYYY-MM-DD, Prague
  place TEXT NOT NULL,             -- an id from src/shared/afterSchool.ts
  created INTEGER NOT NULL,
  PRIMARY KEY (user_id, date)
);
CREATE INDEX after_school_date ON after_school (date, place);
