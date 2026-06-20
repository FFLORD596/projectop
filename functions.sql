-- ============================================================================
-- LOCAL AUTOMATION SYSTEM - Utility Queries
-- ============================================================================
-- These queries can be executed directly on the SQLite database for
-- advanced administration and debugging

-- ============================================================================
-- VIEW: Get all profiles with activity count
-- ============================================================================
CREATE VIEW IF NOT EXISTS profile_stats AS
SELECT 
    p.id,
    p.account_name,
    p.created_at,
    p.updated_at,
    COUNT(CASE WHEN al.status = 'SUCCESS' THEN 1 END) as success_count,
    COUNT(CASE WHEN al.status = 'FAILED' THEN 1 END) as failed_count,
    COUNT(al.id) as total_activities
FROM profiles p
LEFT JOIN activity_logs al ON p.id = al.profile_id
GROUP BY p.id;

-- ============================================================================
-- QUERY: Get recent activities for a specific profile
-- ============================================================================
-- Usage: SELECT * FROM activity_logs WHERE profile_id = 1 ORDER BY timestamp DESC LIMIT 20;

-- ============================================================================
-- QUERY: Get activity summary by action type
-- ============================================================================
-- Usage: SELECT action, status, COUNT(*) as count FROM activity_logs GROUP BY action, status;

-- ============================================================================
-- QUERY: Get all failed tasks with error messages
-- ============================================================================
-- Usage: SELECT * FROM activity_logs WHERE status = 'FAILED' ORDER BY timestamp DESC;

-- ============================================================================
-- QUERY: Clear old logs (older than 30 days)
-- ============================================================================
-- Usage: DELETE FROM activity_logs WHERE timestamp < datetime('now', '-30 days');

-- ============================================================================
-- QUERY: Export activity data to CSV format
-- ============================================================================
-- Usage: SELECT timestamp, target_user_id, action, status FROM activity_logs ORDER BY timestamp DESC;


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
