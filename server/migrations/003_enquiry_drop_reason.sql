BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.enquiries_register
    ADD COLUMN IF NOT EXISTS drop_reason text;

COMMIT;
