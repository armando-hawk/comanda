CREATE TABLE IF NOT EXISTS order_amendments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  type TEXT NOT NULL CHECK (type IN ('modificacion', 'cancelacion')),
  reason TEXT NOT NULL DEFAULT '',
  changed_by TEXT NOT NULL REFERENCES users(id),
  previous_total_minor INTEGER,
  new_total_minor INTEGER,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_amendment_snapshots (
  id TEXT PRIMARY KEY,
  amendment_id TEXT NOT NULL REFERENCES order_amendments(id),
  order_id TEXT NOT NULL REFERENCES orders(id),
  order_item_id TEXT NOT NULL REFERENCES order_items(id),
  item_id TEXT NOT NULL REFERENCES inventory_items(id),
  item_name TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_inventory_adjustments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  amendment_id TEXT NOT NULL REFERENCES order_amendments(id),
  item_id TEXT NOT NULL REFERENCES inventory_items(id),
  movement_id TEXT NOT NULL UNIQUE REFERENCES inventory_movements(id),
  type TEXT NOT NULL CHECK (type IN ('entrada', 'salida')),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_cancellations (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  amendment_id TEXT NOT NULL UNIQUE REFERENCES order_amendments(id),
  reason TEXT NOT NULL,
  cancelled_by TEXT NOT NULL REFERENCES users(id),
  cancelled_at TEXT NOT NULL,
  inventory_restored INTEGER NOT NULL DEFAULT 0 CHECK (inventory_restored IN (0, 1)),
  restore_details_json TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX IF NOT EXISTS idx_order_amendments_order_created ON order_amendments(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_amendment_snapshots_amendment ON order_amendment_snapshots(amendment_id, order_id);
CREATE INDEX IF NOT EXISTS idx_order_inventory_adjustments_order ON order_inventory_adjustments(order_id, created_at DESC);

ALTER TABLE order_items ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1));
ALTER TABLE order_items ADD COLUMN removed_at TEXT;
