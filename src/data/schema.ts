export const SCHEMA_VERSION = 2

export const initialSchema = `
CREATE TABLE workspace (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 64),
  location TEXT NOT NULL CHECK (length(location) BETWEEN 1 AND 64)
);
CREATE TABLE product (
  id INTEGER PRIMARY KEY,
  workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspace(id),
  sku TEXT NOT NULL COLLATE NOCASE CHECK (length(sku) BETWEEN 1 AND 64),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 64),
  lookup_name TEXT NOT NULL,
  UNIQUE (workspace_id, sku)
);
CREATE TABLE barcode_alias (
  id INTEGER PRIMARY KEY,
  workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspace(id),
  product_id INTEGER NOT NULL UNIQUE REFERENCES product(id),
  value TEXT NOT NULL CHECK (length(CAST(value AS BLOB)) BETWEEN 1 AND 128),
  format TEXT NOT NULL CHECK (format IN ('unspecified','ean13','ean8','upc_a','upc_e','code128','code39','qr')),
  UNIQUE (workspace_id, value, format)
);
CREATE TABLE assignment (
  id INTEGER PRIMARY KEY,
  workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspace(id),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  cursor INTEGER NOT NULL DEFAULT 0 CHECK (cursor >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE count_line (
  assignment_id INTEGER NOT NULL REFERENCES assignment(id),
  position INTEGER NOT NULL CHECK (position >= 0),
  product_id INTEGER NOT NULL REFERENCES product(id),
  quantity INTEGER CHECK (quantity IS NULL OR (typeof(quantity) = 'integer' AND quantity BETWEEN 0 AND 100000)),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 180),
  PRIMARY KEY (assignment_id, position),
  UNIQUE (assignment_id, product_id)
);
PRAGMA user_version = 1;
`

export const draftLifecycleMigration = `
ALTER TABLE assignment ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived', 'discarded'));
CREATE INDEX assignment_status_id ON assignment (status, id);
PRAGMA user_version = 2;
`
