-- Metadatos de presentación y etiquetas para mostrar cantidades de forma comprensible.
ALTER TABLE inventory_items ADD COLUMN count_label_singular TEXT NOT NULL DEFAULT 'pieza';
ALTER TABLE inventory_items ADD COLUMN count_label_plural TEXT NOT NULL DEFAULT 'piezas';
ALTER TABLE inventory_items ADD COLUMN purchase_presentation_name TEXT;
ALTER TABLE inventory_items ADD COLUMN purchase_presentation_quantity REAL;

ALTER TABLE inventory_movements ADD COLUMN purchase_presentation_name TEXT;
ALTER TABLE inventory_movements ADD COLUMN purchase_presentation_quantity REAL;
ALTER TABLE inventory_movements ADD COLUMN purchase_presentation_units REAL;
