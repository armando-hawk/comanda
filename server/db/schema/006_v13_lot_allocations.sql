-- Las asignaciones relacionan cada salida con los lotes consumidos mediante FEFO.
ALTER TABLE inventory_lots ADD COLUMN remaining_quantity REAL NOT NULL DEFAULT 0;
UPDATE inventory_lots SET remaining_quantity = quantity WHERE remaining_quantity = 0;

CREATE TABLE IF NOT EXISTS inventory_movement_lots (
  id TEXT PRIMARY KEY,
  movement_id TEXT NOT NULL REFERENCES inventory_movements(id) ON DELETE CASCADE,
  lot_id TEXT NOT NULL REFERENCES inventory_lots(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  UNIQUE(movement_id, lot_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_movement_lots_lot ON inventory_movement_lots(lot_id);
