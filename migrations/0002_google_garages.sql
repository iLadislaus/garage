-- Вход через Google и общий гараж на семью.
-- Таблицы из 0001 ещё пустые в боевой базе, поэтому пересоздаём их с garage_id.
DROP TABLE IF EXISTS cars;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS prefs;
DROP TABLE IF EXISTS push_subscriptions;

CREATE TABLE garages (
  id         TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE users (
  id         TEXT PRIMARY KEY,             -- Google sub
  email      TEXT NOT NULL,
  name       TEXT NOT NULL DEFAULT '',
  picture    TEXT NOT NULL DEFAULT '',
  garage_id  TEXT NOT NULL REFERENCES garages(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX users_garage ON users (garage_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,             -- SHA-256 от токена из cookie
  user_id    TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE invites (
  code       TEXT PRIMARY KEY,
  garage_id  TEXT NOT NULL REFERENCES garages(id),
  expires_at TEXT NOT NULL,
  used_by    TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE cars (
  garage_id  TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (garage_id, id)
);

CREATE TABLE expenses (
  garage_id  TEXT NOT NULL,
  id         TEXT NOT NULL,
  car_id     TEXT NOT NULL,
  cat        TEXT NOT NULL,
  amount     INTEGER NOT NULL,
  at         TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  details    TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (garage_id, id)
);
CREATE INDEX expenses_garage_at ON expenses (garage_id, at);

CREATE TABLE prefs (
  garage_id  TEXT PRIMARY KEY,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE push_subscriptions (
  endpoint   TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  data       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
