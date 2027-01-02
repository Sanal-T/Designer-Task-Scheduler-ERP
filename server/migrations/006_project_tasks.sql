BEGIN;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_break BOOLEAN DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_key TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS earlier_seconds BIGINT NOT NULL DEFAULT 0;
ALTER TABLE task_time_logs ADD COLUMN IF NOT EXISTS work_key TEXT;
ALTER TABLE task_time_logs ADD COLUMN IF NOT EXISTS work_completed_at TEXT;
CREATE INDEX IF NOT EXISTS tasks_project_key ON tasks(project_key);
CREATE INDEX IF NOT EXISTS sessions_work_key ON task_time_logs(task_id, work_key);
UPDATE tasks SET earlier_seconds = total_active_seconds
WHERE total_active_seconds > 0 AND earlier_seconds = 0
AND NOT EXISTS (SELECT 1 FROM task_time_logs WHERE task_id = tasks.id);
COMMIT;
