-- Связь гаража с Aurum (личные финансы): откуда брать заправки.
-- secret хранится только здесь, на сервере; Aurum знает лишь его хэш.
CREATE TABLE aurum_link (
  garage_id  TEXT PRIMARY KEY REFERENCES garages(id),
  secret     TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT '',
  linked_by  TEXT NOT NULL,
  linked_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  dismissed  TEXT NOT NULL DEFAULT '[]' -- id операций Aurum, отмеченных «Не моё»
);
