-- Add updated_by column to products if missing
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS updated_by BIGINT REFERENCES users(id);

-- Optionally set updated_by to created_by for existing rows where available
UPDATE products SET updated_by = created_by WHERE updated_by IS NULL AND created_by IS NOT NULL;
