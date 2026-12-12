BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.enquiries_register
    ADD COLUMN IF NOT EXISTS production_added_at timestamptz;

CREATE OR REPLACE FUNCTION public.fn_dts_record_production_entry()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF lower(trim(NEW.status)) IN ('production', 'under production') THEN
        IF TG_OP = 'INSERT' OR COALESCE(lower(trim(OLD.status)), '') NOT IN ('production', 'under production') THEN
            NEW.production_added_at := statement_timestamp();
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dts_record_production_entry ON public.enquiries_register;
CREATE TRIGGER trg_dts_record_production_entry
    BEFORE INSERT OR UPDATE OF status ON public.enquiries_register
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_record_production_entry();

DO $$
BEGIN
    IF to_regclass('public.sync_outbox_events') IS NOT NULL THEN
        WITH history AS (
            SELECT source_pk, event_seq, record_version, created_at, operation,
                   lower(trim(payload->>'status')) AS status,
                   lag(lower(trim(payload->>'status'))) OVER enquiry_events AS previous_status,
                   lag(record_version) OVER enquiry_events AS previous_version,
                   max(event_seq) FILTER (WHERE operation = 'DELETE')
                       OVER (PARTITION BY source_pk) AS last_delete,
                   max(event_seq) FILTER (
                       WHERE COALESCE(lower(trim(payload->>'status')), '') NOT IN ('production', 'under production')
                   ) OVER (PARTITION BY source_pk) AS last_outside_production
            FROM public.sync_outbox_events
            WHERE source_table = 'enquiries_register'
            WINDOW enquiry_events AS (PARTITION BY source_pk ORDER BY event_seq)
        ), entries AS (
            SELECT DISTINCT ON (source_pk) source_pk, created_at AS added_at,
                   event_seq > COALESCE(last_outside_production, 0) AS in_current_production_run
            FROM history
            WHERE status IN ('production', 'under production')
              AND event_seq > COALESCE(last_delete, 0)
              AND (operation = 'INSERT' OR (
                  operation = 'UPDATE'
                  AND previous_version = record_version - 1
                  AND previous_status NOT IN ('production', 'under production')
              ))
            ORDER BY source_pk, event_seq DESC
        )
        UPDATE public.enquiries_register e
        SET production_added_at = entries.added_at
        FROM entries
        WHERE e.id::text = entries.source_pk
          AND (
              lower(trim(e.status)) = 'completed'
              OR (entries.in_current_production_run AND lower(trim(e.status)) IN ('production', 'under production'))
          )
          AND e.production_added_at IS NULL;
    END IF;
END;
$$;

COMMIT;
