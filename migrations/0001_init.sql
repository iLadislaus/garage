-- Garage: начальная схема D1.
-- Машина и настройки хранятся как JSON, чтобы не мигрировать на каждое новое поле.
CREATE TABLE IF NOT EXISTS cars (
  id         TEXT PRIMARY KEY,
  data       TEXT NOT NULL,              -- JSON: марка, модель, пробег, регламент…
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS expenses (
  id         TEXT PRIMARY KEY,
  car_id     TEXT NOT NULL,
  cat        TEXT NOT NULL,              -- fuel, service, repair, tires, wash, insurance, parking
  amount     INTEGER NOT NULL,           -- гривны
  at         TEXT NOT NULL,              -- ISO-время траты
  note       TEXT NOT NULL DEFAULT '',
  details    TEXT NOT NULL DEFAULT '{}', -- JSON: АЗС, литры, услуги…
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS expenses_car_at ON expenses (car_id, at);

CREATE TABLE IF NOT EXISTS prefs (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Подписки Web Push (для следующего шага).
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint   TEXT PRIMARY KEY,
  data       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
