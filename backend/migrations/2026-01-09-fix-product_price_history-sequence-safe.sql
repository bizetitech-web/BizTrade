-- Safe migration: ensure `product_price_history.id` has an operational sequence and default
-- This migration is defensive: it creates/adjusts a sequence, sets ownership, and sets sequence value
-- It wraps risky operations in EXCEPTION blocks to avoid failing on DBs where the column is an identity.

DO $$
BEGIN
  -- Create sequence if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'S' AND c.relname = 'product_price_history_id_seq'
  ) THEN
    PERFORM pg_catalog.set_config('search_path', current_schema(), false);
    EXECUTE 'CREATE SEQUENCE product_price_history_id_seq START WITH 1';
  END IF;

  -- Attempt to set sequence ownership; ignore failures
  BEGIN
    EXECUTE 'ALTER SEQUENCE product_price_history_id_seq OWNED BY product_price_history.id';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Could not set ownership of product_price_history_id_seq: %', SQLERRM;
  END;

  -- Set sequence value to max(id)+1
  BEGIN
    PERFORM setval('product_price_history_id_seq', COALESCE((SELECT max(id) FROM product_price_history), 0) + 1, false);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Could not set sequence value: %', SQLERRM;
  END;

  -- If the id column does not already have a default expression, try to set it.
  -- This may fail on identity columns; we catch and warn instead of aborting.
  BEGIN
    IF (
      SELECT (SELECT ad.adbin FROM pg_attrdef ad
        JOIN pg_attribute a ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
        WHERE a.attrelid = 'product_price_history'::regclass AND a.attname = 'id')
      IS NULL
    ) THEN
      EXECUTE 'ALTER TABLE product_price_history ALTER COLUMN id SET DEFAULT nextval(''product_price_history_id_seq'')';
    ELSE
      RAISE NOTICE 'product_price_history.id already has a default expression; skipping ALTER.';
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Could not set default on product_price_history.id (likely an identity column): %', SQLERRM;
  END;

  -- Ensure primary key exists
  BEGIN
    EXECUTE 'ALTER TABLE product_price_history ADD CONSTRAINT product_price_history_pkey PRIMARY KEY (id)';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Primary key exists or could not be added: %', SQLERRM;
  END;

END $$;
