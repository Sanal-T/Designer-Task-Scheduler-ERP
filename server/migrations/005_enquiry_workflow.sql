BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.enquiries_register ADD COLUMN IF NOT EXISTS workflow_history jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.enquiries_register ADD COLUMN IF NOT EXISTS workflow_review_required boolean NOT NULL DEFAULT false;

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
                'workflow_history', v_row->'workflow_history',
                'workflow_review_required', v_row->'workflow_review_required',
                'drop_reason', v_row->'drop_reason',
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

-- Preserve available original snapshots before translating status labels.
WITH events AS (
    SELECT source_pk, event_seq, created_at, payload->>'status' AS status,
           lag(payload->>'status') OVER (PARTITION BY source_pk ORDER BY event_seq) AS previous_status
    FROM public.sync_outbox_events
    WHERE source_table = 'enquiries_register' AND operation <> 'DELETE'
), histories AS (
    SELECT source_pk, jsonb_agg(jsonb_build_object('from_status', previous_status, 'to_status', status,
           'created_at', created_at, 'notes', 'Recovered from source history') ORDER BY event_seq) AS history
    FROM events WHERE status IS NOT NULL AND status IS DISTINCT FROM previous_status GROUP BY source_pk
)
UPDATE public.enquiries_register e
SET workflow_history = histories.history
FROM histories WHERE e.id::text = histories.source_pk AND e.workflow_history = '[]'::jsonb;

-- The previous label is preserved even if its actual transition date is unknown.
UPDATE public.enquiries_register
SET workflow_history = workflow_history || jsonb_build_array(jsonb_build_object(
    'from_status', NULL, 'to_status', status, 'created_at', NULL, 'notes', 'Legacy status at migration'))
WHERE workflow_history = '[]'::jsonb OR
      (workflow_history->-1->>'to_status') IS DISTINCT FROM status;

CREATE OR REPLACE FUNCTION public.fn_dts_record_production_entry()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status = 'Production - Details Sent to Production' AND
        (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) AND NEW.production_added_at IS NULL THEN
        NEW.production_added_at := statement_timestamp();
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_dts_workflow_history()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
        NEW.workflow_history := COALESCE(NEW.workflow_history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
            'from_status', CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.status END,
            'to_status', NEW.status, 'created_at', statement_timestamp(),
            'notes', CASE WHEN current_setting('dts.workflow_migration', true) = 'yes' THEN 'Legacy status migration' ELSE NULL END));
        NEW.workflow_review_required := NEW.status NOT IN ('Enquiry', 'Proposal', 'Reccee', 'Design - In Progress', 'Design - Approval Pending', 'Estimation - Pending', 'Estimation - Completed', 'Quotation - Pending', 'Quotation - Completed', 'Quotation - Send', 'Quote - Approval Pending', 'Quote - Dropped', 'Quote - Hold', 'Quote - Confirmed', 'Production - Details Sent to Production', 'Production - Work in Progress', 'Production - Hold', 'Production - Completed', 'Installation - Pending', 'Installation - Progress', 'Installation - Completed', 'Billing - Completed', 'Billing - Send to Client', 'Billing - Hold', 'Payment - Advance Received', 'Payment - Full Amount Received', 'Payment - Closed', 'Feedback - Pending', 'Feedback - Completed');
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_dts_workflow_history ON public.enquiries_register;
CREATE TRIGGER trg_dts_workflow_history BEFORE INSERT OR UPDATE OF status ON public.enquiries_register
FOR EACH ROW EXECUTE FUNCTION public.fn_dts_workflow_history();

SELECT set_config('dts.workflow_migration', 'yes', true);
UPDATE public.enquiries_register SET status = CASE lower(trim(status))
    WHEN 'details pending' THEN 'Enquiry'
    WHEN 'proposal approval pending' THEN 'Proposal'
    WHEN 'site visit' THEN 'Reccee'
    WHEN 'site visit scheduled' THEN 'Reccee'
    WHEN 'measurement pending' THEN 'Reccee'
    WHEN 'designing' THEN 'Design - In Progress'
    WHEN 're designing' THEN 'Design - In Progress'
    WHEN 'design approval pending' THEN 'Design - Approval Pending'
    WHEN 'quote pending' THEN 'Quotation - Pending'
    WHEN 'quote sent' THEN 'Quotation - Send'
    WHEN 'sent to client' THEN 'Quotation - Send'
    WHEN 'sent to customer' THEN 'Quotation - Send'
    WHEN 'sent to costumer' THEN 'Quotation - Send'
    WHEN 'quote approval pending' THEN 'Quote - Approval Pending'
    WHEN 'work confirmed' THEN 'Quote - Confirmed'
    WHEN 'production' THEN 'Production - Work in Progress'
    WHEN 'under production' THEN 'Production - Work in Progress'
    WHEN 'printing' THEN 'Production - Work in Progress'
    WHEN 'cutting' THEN 'Production - Work in Progress'
    WHEN 'under installation' THEN 'Installation - Progress'
    WHEN 'erection pending' THEN 'Installation - Pending'
    WHEN 'dropped' THEN 'Quote - Dropped'
    WHEN 'drop works' THEN 'Quote - Dropped'
    WHEN 'enquiry' THEN 'Enquiry'
    WHEN 'proposal' THEN 'Proposal'
    WHEN 'reccee' THEN 'Reccee'
    WHEN 'design - in progress' THEN 'Design - In Progress'
    WHEN 'design - approval pending' THEN 'Design - Approval Pending'
    WHEN 'estimation - pending' THEN 'Estimation - Pending'
    WHEN 'estimation - completed' THEN 'Estimation - Completed'
    WHEN 'quotation - pending' THEN 'Quotation - Pending'
    WHEN 'quotation - completed' THEN 'Quotation - Completed'
    WHEN 'quotation - send' THEN 'Quotation - Send'
    WHEN 'quote - approval pending' THEN 'Quote - Approval Pending'
    WHEN 'quote - dropped' THEN 'Quote - Dropped'
    WHEN 'quote - hold' THEN 'Quote - Hold'
    WHEN 'quote - confirmed' THEN 'Quote - Confirmed'
    WHEN 'production - details sent to production' THEN 'Production - Details Sent to Production'
    WHEN 'production - work in progress' THEN 'Production - Work in Progress'
    WHEN 'production - hold' THEN 'Production - Hold'
    WHEN 'production - completed' THEN 'Production - Completed'
    WHEN 'installation - pending' THEN 'Installation - Pending'
    WHEN 'installation - progress' THEN 'Installation - Progress'
    WHEN 'installation - completed' THEN 'Installation - Completed'
    WHEN 'billing - completed' THEN 'Billing - Completed'
    WHEN 'billing - send to client' THEN 'Billing - Send to Client'
    WHEN 'billing - hold' THEN 'Billing - Hold'
    WHEN 'payment - advance received' THEN 'Payment - Advance Received'
    WHEN 'payment - full amount received' THEN 'Payment - Full Amount Received'
    WHEN 'payment - closed' THEN 'Payment - Closed'
    WHEN 'feedback - pending' THEN 'Feedback - Pending'
    WHEN 'feedback - completed' THEN 'Feedback - Completed'
    ELSE status END
WHERE status IS DISTINCT FROM (CASE lower(trim(status))
    WHEN 'details pending' THEN 'Enquiry'
    WHEN 'proposal approval pending' THEN 'Proposal'
    WHEN 'site visit' THEN 'Reccee'
    WHEN 'site visit scheduled' THEN 'Reccee'
    WHEN 'measurement pending' THEN 'Reccee'
    WHEN 'designing' THEN 'Design - In Progress'
    WHEN 're designing' THEN 'Design - In Progress'
    WHEN 'design approval pending' THEN 'Design - Approval Pending'
    WHEN 'quote pending' THEN 'Quotation - Pending'
    WHEN 'quote sent' THEN 'Quotation - Send'
    WHEN 'sent to client' THEN 'Quotation - Send'
    WHEN 'sent to customer' THEN 'Quotation - Send'
    WHEN 'sent to costumer' THEN 'Quotation - Send'
    WHEN 'quote approval pending' THEN 'Quote - Approval Pending'
    WHEN 'work confirmed' THEN 'Quote - Confirmed'
    WHEN 'production' THEN 'Production - Work in Progress'
    WHEN 'under production' THEN 'Production - Work in Progress'
    WHEN 'printing' THEN 'Production - Work in Progress'
    WHEN 'cutting' THEN 'Production - Work in Progress'
    WHEN 'under installation' THEN 'Installation - Progress'
    WHEN 'erection pending' THEN 'Installation - Pending'
    WHEN 'dropped' THEN 'Quote - Dropped'
    WHEN 'drop works' THEN 'Quote - Dropped'
    WHEN 'enquiry' THEN 'Enquiry'
    WHEN 'proposal' THEN 'Proposal'
    WHEN 'reccee' THEN 'Reccee'
    WHEN 'design - in progress' THEN 'Design - In Progress'
    WHEN 'design - approval pending' THEN 'Design - Approval Pending'
    WHEN 'estimation - pending' THEN 'Estimation - Pending'
    WHEN 'estimation - completed' THEN 'Estimation - Completed'
    WHEN 'quotation - pending' THEN 'Quotation - Pending'
    WHEN 'quotation - completed' THEN 'Quotation - Completed'
    WHEN 'quotation - send' THEN 'Quotation - Send'
    WHEN 'quote - approval pending' THEN 'Quote - Approval Pending'
    WHEN 'quote - dropped' THEN 'Quote - Dropped'
    WHEN 'quote - hold' THEN 'Quote - Hold'
    WHEN 'quote - confirmed' THEN 'Quote - Confirmed'
    WHEN 'production - details sent to production' THEN 'Production - Details Sent to Production'
    WHEN 'production - work in progress' THEN 'Production - Work in Progress'
    WHEN 'production - hold' THEN 'Production - Hold'
    WHEN 'production - completed' THEN 'Production - Completed'
    WHEN 'installation - pending' THEN 'Installation - Pending'
    WHEN 'installation - progress' THEN 'Installation - Progress'
    WHEN 'installation - completed' THEN 'Installation - Completed'
    WHEN 'billing - completed' THEN 'Billing - Completed'
    WHEN 'billing - send to client' THEN 'Billing - Send to Client'
    WHEN 'billing - hold' THEN 'Billing - Hold'
    WHEN 'payment - advance received' THEN 'Payment - Advance Received'
    WHEN 'payment - full amount received' THEN 'Payment - Full Amount Received'
    WHEN 'payment - closed' THEN 'Payment - Closed'
    WHEN 'feedback - pending' THEN 'Feedback - Pending'
    WHEN 'feedback - completed' THEN 'Feedback - Completed'
    ELSE status END);
UPDATE public.enquiries_register SET workflow_review_required = status NOT IN ('Enquiry', 'Proposal', 'Reccee', 'Design - In Progress', 'Design - Approval Pending', 'Estimation - Pending', 'Estimation - Completed', 'Quotation - Pending', 'Quotation - Completed', 'Quotation - Send', 'Quote - Approval Pending', 'Quote - Dropped', 'Quote - Hold', 'Quote - Confirmed', 'Production - Details Sent to Production', 'Production - Work in Progress', 'Production - Hold', 'Production - Completed', 'Installation - Pending', 'Installation - Progress', 'Installation - Completed', 'Billing - Completed', 'Billing - Send to Client', 'Billing - Hold', 'Payment - Advance Received', 'Payment - Full Amount Received', 'Payment - Closed', 'Feedback - Pending', 'Feedback - Completed')
WHERE workflow_review_required IS DISTINCT FROM (status NOT IN ('Enquiry', 'Proposal', 'Reccee', 'Design - In Progress', 'Design - Approval Pending', 'Estimation - Pending', 'Estimation - Completed', 'Quotation - Pending', 'Quotation - Completed', 'Quotation - Send', 'Quote - Approval Pending', 'Quote - Dropped', 'Quote - Hold', 'Quote - Confirmed', 'Production - Details Sent to Production', 'Production - Work in Progress', 'Production - Hold', 'Production - Completed', 'Installation - Pending', 'Installation - Progress', 'Installation - Completed', 'Billing - Completed', 'Billing - Send to Client', 'Billing - Hold', 'Payment - Advance Received', 'Payment - Full Amount Received', 'Payment - Closed', 'Feedback - Pending', 'Feedback - Completed'));
COMMIT;
