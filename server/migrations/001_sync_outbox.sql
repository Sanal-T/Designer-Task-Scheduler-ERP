-- ============================================================================
-- Additive Sync Outbox Migration for Designer Task Scheduler
-- Safe to run repeatedly (idempotent). Does NOT alter existing business tables.
-- Explicitly allowlists columns to exclude passwords, bank details, and gov IDs.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.sync_record_versions (
    source_table TEXT NOT NULL,
    source_pk TEXT NOT NULL,
    current_version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (source_table, source_pk)
);

CREATE TABLE IF NOT EXISTS public.sync_outbox_events (
    event_seq BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    source_system TEXT NOT NULL DEFAULT 'designer_task_scheduler',
    source_table TEXT NOT NULL,
    source_pk TEXT NOT NULL,
    operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
    record_version BIGINT NOT NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acked_at TIMESTAMPTZ NULL,
    ack_attempt_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_dts_outbox_unacked
    ON public.sync_outbox_events (event_seq ASC)
    WHERE acked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_dts_outbox_acked_at
    ON public.sync_outbox_events (acked_at)
    WHERE acked_at IS NOT NULL;

-- Atomic per-record monotonic version generator
CREATE OR REPLACE FUNCTION public.fn_sync_next_record_version(p_table TEXT, p_pk TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
    v_next BIGINT;
BEGIN
    INSERT INTO public.sync_record_versions (source_table, source_pk, current_version, updated_at)
    VALUES (p_table, p_pk, 1, NOW())
    ON CONFLICT (source_table, source_pk)
    DO UPDATE SET
        current_version = public.sync_record_versions.current_version + 1,
        updated_at = NOW()
    RETURNING current_version INTO v_next;

    RETURN v_next;
END;
$$;

-- Trigger function with strict per-table allowlisted columns (NO PII secrets / passwords)
CREATE OR REPLACE FUNCTION public.fn_dts_capture_outbox()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_pk TEXT;
    v_ver BIGINT;
    v_payload JSONB;
    v_is_deleted BOOLEAN := FALSE;
    v_row JSONB;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_row := to_jsonb(OLD);
        v_is_deleted := TRUE;
    ELSE
        v_row := to_jsonb(NEW);
    END IF;

    v_pk := v_row ->> 'id';

    IF TG_TABLE_NAME = 'enquiries_register' THEN
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'sl_no', v_row->'sl_no', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'sl_no', v_row->'sl_no',
                'department', v_row->'department',
                'sub_category', v_row->'sub_category',
                'project_name', v_row->'project_name',
                'client_name', v_row->'client_name',
                'client_phone', v_row->'client_phone',
                'client_email', v_row->'client_email',
                'site_location', v_row->'site_location',
                'reference', v_row->'reference',
                'designer_id', v_row->'designer_id',
                'designer_name', v_row->'designer_name',
                'start_date', v_row->'start_date',
                'target_date', v_row->'target_date',
                'design_assigned_date', v_row->'design_assigned_date',
                'design_approved_date', v_row->'design_approved_date',
                'design_advance_status', v_row->'design_advance_status',
                'design_advance_amount', v_row->'design_advance_amount',
                'is_quote_requested', v_row->'is_quote_requested',
                'quote_done_date', v_row->'quote_done_date',
                'quotation_number', v_row->'quotation_number',
                'quotation_amount', v_row->'quotation_amount',
                'execution_advance_status', v_row->'execution_advance_status',
                'execution_advance_amount', v_row->'execution_advance_amount',
                'final_balance_amount', v_row->'final_balance_amount',
                'job_card_no', v_row->'job_card_no',
                'job_card_date', v_row->'job_card_date',
                'status', v_row->'status',
                'site_visit_date', v_row->'site_visit_date',
                'site_supervisor_id', v_row->'site_supervisor_id',
                'site_supervisor_name', v_row->'site_supervisor_name',
                'remarks', v_row->'remarks',
                'priority', v_row->'priority',
                'workflow_stage', v_row->'workflow_stage',
                'linked_task_id', v_row->'linked_task_id',
                'linked_task_title', v_row->'linked_task_title',
                'linked_quotation_id', v_row->'linked_quotation_id',
                'linked_work_confirmed_id', v_row->'linked_work_confirmed_id',
                'created_at', v_row->'created_at',
                'updated_at', v_row->'updated_at'
            )
        END;

    ELSIF TG_TABLE_NAME = 'tasks' THEN
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'user_id', v_row->'user_id',
                'title', v_row->'title',
                'description', v_row->'description',
                'priority', v_row->'priority',
                'task_date', v_row->'task_date',
                'status', v_row->'status',
                'reason', v_row->'reason',
                'is_midday', v_row->'is_midday',
                'is_break', COALESCE(v_row->'is_break', 'false'::jsonb),
                'timer_status', v_row->'timer_status',
                'total_active_seconds', v_row->'total_active_seconds',
                'deadline_at', v_row->'deadline_at',
                'first_started_at', v_row->'first_started_at',
                'completed_at', v_row->'completed_at',
                'assigned_by_id', v_row->'assigned_by_id',
                'delegated_by_id', v_row->'delegated_by_id',
                'created_at', v_row->'created_at',
                'updated_at', v_row->'updated_at'
            )
        END;

    ELSIF TG_TABLE_NAME = 'users' THEN
        -- Strict allowlist: NEVER include password, last_login_ip, or last_device
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'name', v_row->'name',
                'role', v_row->'role',
                'specialization', v_row->'specialization',
                'department', v_row->'department',
                'email', v_row->'email',
                'phone', v_row->'phone',
                'status', v_row->'status',
                'reports_to_id', v_row->'reports_to_id',
                'created_at', v_row->'created_at'
            )
        END;
        IF NOT v_is_deleted AND LOWER(COALESCE(v_row ->> 'status', 'active')) IN ('inactive', 'deleted', 'archived', 'suspended') THEN
            v_is_deleted := TRUE;
        END IF;

    ELSIF TG_TABLE_NAME = 'employee_profiles' THEN
        -- Minimum work-directory allowlist ONLY: NO salary_ctc, bank_*, aadhaar_no, pan_no, passport_no, address, dob
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'user_id', v_row->'user_id', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'user_id', v_row->'user_id',
                'employee_code', v_row->'employee_code',
                'designation', v_row->'designation',
                'department', v_row->'department',
                'employment_type', v_row->'employment_type',
                'work_shift', v_row->'work_shift',
                'work_location', v_row->'work_location',
                'reporting_manager', v_row->'reporting_manager',
                'joining_date', v_row->'joining_date',
                'updated_at', v_row->'updated_at'
            )
        END;

    ELSIF TG_TABLE_NAME = 'accounts_work_confirmed' THEN
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'project_name', v_row->'project_name',
                'client_name', v_row->'client_name',
                'client_phone', v_row->'client_phone',
                'client_email', v_row->'client_email',
                'project_category', v_row->'project_category',
                'confirmed_quotation_no', v_row->'confirmed_quotation_no',
                'quotation_amount', v_row->'quotation_amount',
                'advance_received', v_row->'advance_received',
                'balance_amount', v_row->'balance_amount',
                'billing_status', v_row->'billing_status',
                'designer_assigned', v_row->'designer_assigned',
                'production_status', v_row->'production_status',
                'job_card_no', v_row->'job_card_no',
                'job_card_date', v_row->'job_card_date',
                'created_at', v_row->'created_at',
                'updated_at', v_row->'updated_at'
            )
        END;

    ELSIF TG_TABLE_NAME = 'complaints_register' THEN
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'sl_no', v_row->'sl_no', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'sl_no', v_row->'sl_no',
                'complaint_date', v_row->'complaint_date',
                'client_name', v_row->'client_name',
                'client_phone', v_row->'client_phone',
                'category', v_row->'category',
                'complaint_details', v_row->'complaint_details',
                'delayed_date', v_row->'delayed_date',
                'rectified_date', v_row->'rectified_date',
                'rectified_by', v_row->'rectified_by',
                'billing_warranty_type', v_row->'billing_warranty_type',
                'bill_amount', v_row->'bill_amount',
                'bill_reference', v_row->'bill_reference',
                'warranty_details', v_row->'warranty_details',
                'status', v_row->'status',
                'linked_task_id', v_row->'linked_task_id',
                'linked_task_title', v_row->'linked_task_title',
                'assigned_to_id', v_row->'assigned_to_id',
                'assigned_to_name', v_row->'assigned_to_name',
                'resolution_notes', v_row->'resolution_notes',
                'priority', v_row->'priority',
                'created_at', v_row->'created_at',
                'updated_at', v_row->'updated_at'
            )
        END;

    ELSIF TG_TABLE_NAME = 'accounts_quotations' THEN
        v_payload := CASE WHEN v_is_deleted THEN
            jsonb_build_object('id', v_row->'id', 'deleted_at', NOW())
        ELSE
            jsonb_build_object(
                'id', v_row->'id',
                'quotation_no', v_row->'quotation_no',
                'client_name', v_row->'client_name',
                'client_phone', v_row->'client_phone',
                'project_title', v_row->'project_title',
                'department', v_row->'department',
                'estimated_amount', v_row->'estimated_amount',
                'status', v_row->'status',
                'quotation_date', v_row->'quotation_date',
                'valid_until', v_row->'valid_until',
                'prepared_by', v_row->'prepared_by',
                'created_at', v_row->'created_at',
                'updated_at', v_row->'updated_at'
            )
        END;
    END IF;

    v_ver := public.fn_sync_next_record_version(TG_TABLE_NAME, v_pk);

    INSERT INTO public.sync_outbox_events (
        source_system, source_table, source_pk, operation,
        record_version, is_deleted, payload
    ) VALUES (
        'designer_task_scheduler', TG_TABLE_NAME, v_pk, TG_OP,
        v_ver, v_is_deleted, v_payload
    );

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_dts_enquiries_outbox ON public.enquiries_register;
CREATE TRIGGER trg_dts_enquiries_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.enquiries_register
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_tasks_outbox ON public.tasks;
CREATE TRIGGER trg_dts_tasks_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_users_outbox ON public.users;
CREATE TRIGGER trg_dts_users_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_employee_profiles_outbox ON public.employee_profiles;
CREATE TRIGGER trg_dts_employee_profiles_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.employee_profiles
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_work_confirmed_outbox ON public.accounts_work_confirmed;
CREATE TRIGGER trg_dts_work_confirmed_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.accounts_work_confirmed
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_complaints_outbox ON public.complaints_register;
CREATE TRIGGER trg_dts_complaints_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.complaints_register
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

DROP TRIGGER IF EXISTS trg_dts_accounts_quotations_outbox ON public.accounts_quotations;
CREATE TRIGGER trg_dts_accounts_quotations_outbox
    AFTER INSERT OR UPDATE OR DELETE ON public.accounts_quotations
    FOR EACH ROW EXECUTE FUNCTION public.fn_dts_capture_outbox();

-- Retention cleanup function (never deletes un-acked events)
CREATE OR REPLACE FUNCTION public.fn_sync_purge_acked_outbox(p_retention_days INTEGER DEFAULT 14)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_deleted INTEGER;
BEGIN
    DELETE FROM public.sync_outbox_events
    WHERE acked_at IS NOT NULL
      AND acked_at < NOW() - (p_retention_days || ' days')::INTERVAL;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

COMMIT;
