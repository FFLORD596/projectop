-- ============================================================================
-- LOCAL AUTOMATION SYSTEM - SQLite Database Schema
-- ============================================================================
-- This schema is auto-created by backend.py on startup
-- You can run this manually to recreate the database structure

-- ============================================================================
-- PROFILES TABLE
-- Stores authenticated user sessions and credentials
-- ============================================================================
CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_name TEXT UNIQUE NOT NULL,
    session_data TEXT NOT NULL,  -- JSON: cookies, local storage, auth tokens
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- ACTIVITY LOGS TABLE
-- Records all automation task executions with timestamps and status
-- ============================================================================
CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    target_user_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('follow', 'like')),
    status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'PARTIAL')),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    error_message TEXT,
    FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_activity_logs_profile_id ON activity_logs(profile_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_timestamp ON activity_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_status ON activity_logs(status);


-- Policies for tasks
CREATE POLICY "Admins can manage their own tasks"
    ON tasks
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policies for task_executions
CREATE POLICY "Admins can view executions of their tasks"
    ON task_executions
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM tasks
            WHERE tasks.id = task_executions.task_id
            AND tasks.user_id = auth.uid()
        )
    );

CREATE POLICY "Admins can insert executions for their tasks"
    ON task_executions
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM tasks
            WHERE tasks.id = task_executions.task_id
            AND tasks.user_id = auth.uid()
        )
    );

-- 5. Realtime Setup
-- Enable realtime for tasks and task_executions
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE task_executions;
ALTER PUBLICATION supabase_realtime ADD TABLE tiktok_accounts;
