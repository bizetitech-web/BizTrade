-- Add manager_user_id FK and meta JSONB to warehouses
-- Date: 2026-01-23

BEGIN;

ALTER TABLE warehouses
  ADD COLUMN IF NOT EXISTS manager_user_id BIGINT REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS meta JSONB;

-- Try best-effort backfill: match contact_person to users by exact name or email
-- Populate manager_user_id where a clear match exists
UPDATE warehouses w
SET manager_user_id = u.id
FROM users u
WHERE (
  lower(trim(w.contact_person)) = lower(concat(u.first_name, ' ', u.last_name))
  OR lower(trim(w.contact_person)) = lower(u.email)
  OR w.contact_person ILIKE ('%' || u.email || '%')
)
AND w.manager_user_id IS NULL
AND w.contact_person IS NOT NULL;

-- For warehouses where we couldn't match, persist the legacy contact into meta.legacyContact
UPDATE warehouses
SET meta = jsonb_build_object('legacyContact', coalesce(contact_person, ''))
WHERE manager_user_id IS NULL AND (meta IS NULL OR meta = 'null') AND contact_person IS NOT NULL;

COMMIT;

-- Down (manual):
-- ALTER TABLE warehouses DROP COLUMN IF EXISTS manager_user_id;
-- ALTER TABLE warehouses DROP COLUMN IF EXISTS meta;
