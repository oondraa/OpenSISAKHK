-- Moving to openkyberna.cz: a one-time link that carries the signed-in session from the old origin to the new one.
-- Only the random id travels in the URL; the sealed session waits here for at most two minutes and is used once.
CREATE TABLE handoffs (
  id TEXT PRIMARY KEY,
  sealed TEXT NOT NULL,
  exp INTEGER NOT NULL
);
