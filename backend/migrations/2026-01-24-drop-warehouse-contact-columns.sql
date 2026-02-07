-- Backfill contact_phone into meta.legacyContactPhone if not already present
UPDATE warehouses
SET meta = COALESCE(meta, '{}'::jsonb) || jsonb_build_object('legacyContactPhone', contact_phone)
WHERE contact_phone IS NOT NULL AND (meta IS NULL OR (meta->>'legacyContactPhone') IS NULL);

-- Drop deprecated columns
ALTER TABLE warehouses DROP COLUMN IF EXISTS contact_phone;
ALTER TABLE warehouses DROP COLUMN IF EXISTS contact_person;
