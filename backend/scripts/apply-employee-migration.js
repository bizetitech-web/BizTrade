const db = require('../src/database/db');

const sql = `
-- Backfill employees.user_id by matching emails
UPDATE employees e
SET user_id = u.id
FROM users u
WHERE e.user_id IS NULL
  AND lower(trim(u.email)) = lower(trim(e.email));

-- Add unique constraint on user_id if not present
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        WHERE c.contype = 'u'
          AND t.relname = 'employees'
    ) THEN
        ALTER TABLE employees ADD CONSTRAINT employees_user_id_unique UNIQUE (user_id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping add unique constraint on employees.user_id: %', SQLERRM;
END$$;

-- Add foreign key constraint on user_id if not present
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_name = 'employees'
          AND kcu.column_name = 'user_id'
    ) THEN
        ALTER TABLE employees ADD CONSTRAINT employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping add foreign key on employees.user_id: %', SQLERRM;
END$$;

-- Drop duplicated identity/contact columns if they exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='email') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS email CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='first_name') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS first_name CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='last_name') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS last_name CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='phone') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS phone CASCADE;
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping drop identity columns on employees: %', SQLERRM;
END$$;
`;

async function run() {
    try {
        console.log('Applying employee->user migration...');
        const res = await db.query(sql);
        console.log('Migration applied.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

run();
