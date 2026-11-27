ALTER TABLE products ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_products_archived_updated ON products(archived, updated_at DESC);
