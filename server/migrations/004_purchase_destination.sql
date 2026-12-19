BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.accounts_purchases
    ADD COLUMN IF NOT EXISTS purchase_destination text,
    ADD COLUMN IF NOT EXISTS site_name text;

COMMIT;
