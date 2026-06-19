-- Function to initialize a task and link accounts
CREATE OR REPLACE FUNCTION initialize_bulk_task(
    p_task_type TEXT,
    p_target_url TEXT
)
RETURNS UUID AS $$
DECLARE
    v_task_id UUID;
    v_account_count INTEGER;
BEGIN
    -- 1. Get count of active accounts for the user
    SELECT COUNT(*) INTO v_account_count
    FROM tiktok_accounts
    WHERE user_id = auth.uid() AND status = 'active';

    IF v_account_count = 0 THEN
        RAISE EXCEPTION 'No active TikTok accounts found.';
    END IF;

    -- 2. Create the task
    INSERT INTO tasks (type, target_url, status, total_accounts, completed_accounts, user_id)
    VALUES (p_task_type, p_target_url, 'processing', v_account_count, 0, auth.uid())
    RETURNING id INTO v_task_id;

    RETURN v_task_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to record execution and update task progress
CREATE OR REPLACE FUNCTION record_task_execution(
    p_task_id UUID,
    p_account_id UUID,
    p_status TEXT,
    p_error_msg TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    -- 1. Insert into task_executions
    INSERT INTO task_executions (task_id, account_id, status, error_msg)
    VALUES (p_task_id, p_account_id, p_status, p_error_msg);

    -- 2. Update task progress
    UPDATE tasks
    SET completed_accounts = completed_accounts + 1,
        status = CASE 
            WHEN completed_accounts + 1 >= total_accounts THEN 'completed'
            ELSE 'processing'
        END
    WHERE id = p_task_id;

    -- 3. Update account last_used_at
    UPDATE tiktok_accounts
    SET last_used_at = NOW()
    WHERE id = p_account_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get next available account for a task
-- This helps in sequential execution with rate limiting logic
CREATE OR REPLACE FUNCTION get_accounts_for_task(p_task_id UUID)
RETURNS TABLE (
    id UUID,
    username TEXT,
    session_data JSONB,
    proxy_url TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT ta.id, ta.username, ta.session_data, ta.proxy_url
    FROM tiktok_accounts ta
    JOIN tasks t ON t.user_id = ta.user_id
    WHERE t.id = p_task_id
    AND ta.status = 'active'
    ORDER BY ta.last_used_at ASC NULLS FIRST;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
