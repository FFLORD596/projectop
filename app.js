// ============================================================================
// LOCAL AUTOMATION SYSTEM - JAVASCRIPT CONTROLLER (Phase 4: Step 9)
// ============================================================================

const API_BASE_URL = 'http://127.0.0.1:5000/api';

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

let currentProfile = null;
let profiles = [];
let activityLogs = [];

// ============================================================================
// INITIALIZATION
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    console.log('Initializing Automation System...');
    
    // Check if backend is running
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
            logToDashboard('✓ Backend API Connected', 'success');
            loadProfiles();
            setupEventListeners();
        } else {
            logToDashboard('✗ Backend API not responding', 'error');
        }
    } catch (error) {
        logToDashboard('✗ Cannot reach backend. Ensure backend.py is running on port 5000', 'error');
        console.error('Backend connection error:', error);
    }
}

function setupEventListeners() {
    // Auto-Login from URL button
    document.getElementById('auto-go-btn')?.addEventListener('click', handleAutoLoginFromURL);
    
    // Email/Password Login button
    document.getElementById('login-btn')?.addEventListener('click', handleEmailPasswordLogin);
    
    // Quick Import button
    document.getElementById('quick-import-btn')?.addEventListener('click', handleQuickImport);
    
    // Save Profile button
    document.getElementById('save-profile-btn')?.addEventListener('click', handleSaveProfile);
    
    // Extract Session button
    document.getElementById('extract-session-btn')?.addEventListener('click', handleExtractSession);
    
    // Execute Follow button
    document.getElementById('trigger-follow-btn')?.addEventListener('click', () => handleRunTask('follow'));
    
    // Execute Like button
    document.getElementById('trigger-like-btn')?.addEventListener('click', () => handleRunTask('like'));
    
    // Refresh Logs button
    document.getElementById('refresh-logs-btn')?.addEventListener('click', loadActivityLogs);
}

// ============================================================================
// PROFILE MANAGEMENT (Phase 4: Step 9 - Fetch API)
// ============================================================================

async function handleEmailPasswordLogin() {
    const email = document.getElementById('login-email')?.value?.trim();
    const password = document.getElementById('login-password')?.value?.trim();
    const accountName = document.getElementById('login-account-name')?.value?.trim();
    
    if (!email || !password) {
        logToDashboard('✗ Please enter email and password', 'error');
        return;
    }
    
    if (!accountName) {
        logToDashboard('✗ Please enter an account name to save', 'error');
        return;
    }
    
    try {
        logToDashboard('🔐 Logging into TikTok...', 'info');
        logToDashboard('⏱️ This may take 30-60 seconds', 'info');
        
        const response = await fetch(`${API_BASE_URL}/login-with-credentials`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password,
                account_name: accountName
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            logToDashboard(`✅ SUCCESS! Logged in as @${result.username}`, 'success');
            logToDashboard(`✓ Session saved as "${accountName}"`, 'success');
            logToDashboard('✓ You can now use this profile for automation', 'success');
            
            // Clear login fields
            document.getElementById('login-email').value = '';
            document.getElementById('login-password').value = '';
            document.getElementById('login-account-name').value = '';
            
            // Reload profiles
            await loadProfiles();
        } else {
            logToDashboard(`✗ Login failed: ${result.message}`, 'error');
            if (result.details) {
                logToDashboard(`Details: ${result.details}`, 'error');
            }
        }
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Login error:', error);
    }
}

async function handleAutoLoginFromURL() {
    const profileUrl = document.getElementById('auto-profile-url')?.value?.trim();
    const likeCount = parseInt(document.getElementById('auto-like-count')?.value || 10);
    
    if (!profileUrl) {
        logToDashboard('✗ Please paste a TikTok profile URL', 'error');
        return;
    }
    
    if (!profileUrl.includes('tiktok.com')) {
        logToDashboard('✗ Invalid URL. Must be from tiktok.com', 'error');
        return;
    }
    
    try {
        logToDashboard('🚀 INSTANT AUTO-LOGIN MODE ACTIVATED', 'success');
        logToDashboard('📱 Opening your profile...', 'info');
        logToDashboard('⏱️ This may take 10-30 seconds depending on the number of videos', 'info');
        
        const response = await fetch(`${API_BASE_URL}/auto-login-from-url`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                profile_url: profileUrl,
                auto_like_count: likeCount
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            logToDashboard(`✅ SUCCESS! Profile @${result.username} automated`, 'success');
            
            if (result.result) {
                const res = result.result;
                if (res.liked_count !== undefined) {
                    logToDashboard(`✓ Liked ${res.liked_count}/${res.total} videos`, 'success');
                }
            }
            
            // Clear URL field
            document.getElementById('auto-profile-url').value = '';
            
            // Reload profiles and logs
            await loadProfiles();
            await loadActivityLogs();
        } else {
            logToDashboard(`✗ Error: ${result.message}`, 'error');
        }
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Auto-login error:', error);
    }
}

async function handleQuickImport() {
    const profileName = document.getElementById('quick-import-name')?.value;
    const cookiesJson = document.getElementById('quick-import-cookies')?.value;
    
    if (!profileName || !cookiesJson) {
        logToDashboard('✗ Profile name and cookies are required', 'error');
        return;
    }
    
    try {
        logToDashboard('⚡ INSTANT MODE: Importing cookies...', 'info');
        
        let cookies;
        try {
            cookies = JSON.parse(cookiesJson);
        } catch {
            logToDashboard('✗ Invalid JSON format for cookies', 'error');
            return;
        }
        
        const response = await fetch(`${API_BASE_URL}/quick-import`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                account_name: profileName,
                cookies: cookies
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            logToDashboard(`✓ INSTANT MODE ACTIVATED!`, 'success');
            logToDashboard(`✓ Profile "${profileName}" ready to automate`, 'success');
            
            // Clear form
            document.getElementById('quick-import-name').value = '';
            document.getElementById('quick-import-cookies').value = '';
            
            // Reload profiles
            await loadProfiles();
        } else {
            logToDashboard(`✗ Error: ${result.message}`, 'error');
        }
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Quick import error:', error);
    }
}

async function handleExtractSession() {
    const email = document.getElementById('extract-email')?.value;
    const password = document.getElementById('extract-password')?.value;
    
    if (!email || !password) {
        logToDashboard('✗ Email and password are required', 'error');
        return;
    }
    
    try {
        logToDashboard(`Extracting TikTok session for ${email}...`, 'info');
        
        const response = await fetch(`${API_BASE_URL}/extract-session`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Auto-fill the session data field
            const accountName = email.split('@')[0] || email;
            document.getElementById('account-name').value = accountName;
            document.getElementById('session-data').value = JSON.stringify(result.session_data, null, 2);
            
            logToDashboard(`✓ Session extracted! Login required in popup browser window.`, 'success');
            logToDashboard(`✓ Session data auto-filled. Click "Save Credentials" to store.`, 'success');
            
            // Clear form
            document.getElementById('extract-email').value = '';
            document.getElementById('extract-password').value = '';
        } else {
            logToDashboard(`✗ Error: ${result.message}`, 'error');
        }
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Extract session error:', error);
    }
}

async function handleSaveProfile() {
    const accountName = document.getElementById('account-name')?.value;
    const sessionData = document.getElementById('session-data')?.value;
    
    if (!accountName || !sessionData) {
        logToDashboard('✗ Account name and session data are required', 'error');
        return;
    }
    
    try {
        logToDashboard(`Saving profile: ${accountName}...`, 'info');
        
        const response = await fetch(`${API_BASE_URL}/save-profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                account_name: accountName,
                session_data: sessionData
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            logToDashboard(`✓ Profile "${accountName}" saved successfully to SQLite DB`, 'success');
            document.getElementById('account-name').value = '';
            document.getElementById('session-data').value = '';
            await loadProfiles();
        } else {
            logToDashboard(`✗ Error: ${result.message}`, 'error');
        }
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Save profile error:', error);
    }
}

async function loadProfiles() {
    try {
        const response = await fetch(`${API_BASE_URL}/get-profiles`);
        const result = await response.json();
        
        if (result.success) {
            profiles = result.profiles;
            updateProfileDropdowns();
            logToDashboard(`✓ Loaded ${profiles.length} profile(s)`, 'success');
        }
    } catch (error) {
        logToDashboard(`✗ Error loading profiles: ${error.message}`, 'error');
        console.error('Load profiles error:', error);
    }
}

function updateProfileDropdowns() {
    const select = document.getElementById('profile-select');
    if (!select) return;
    
    select.innerHTML = '<option value="">-- Select Profile --</option>';
    profiles.forEach(profile => {
        const option = document.createElement('option');
        option.value = profile.id;
        option.textContent = profile.account_name;
        select.appendChild(option);
    });
    
    // Update profile list display
    const listContainer = document.getElementById('profile-list');
    if (listContainer) {
        listContainer.innerHTML = profiles.map(p => `
            <div class="profile-item">
                <span>${p.account_name}</span>
                <small>${new Date(p.updated_at).toLocaleString()}</small>
            </div>
        `).join('');
    }
}

// ============================================================================
// TASK EXECUTION (Phase 4: Step 9 - Fetch API)
// ============================================================================

async function handleRunTask(actionType) {
    const profileId = document.getElementById('profile-select')?.value;
    const targetUserId = document.getElementById('target-user-id')?.value;
    
    if (!profileId) {
        logToDashboard('✗ Please select a profile', 'error');
        return;
    }
    
    if (!targetUserId) {
        logToDashboard('✗ Please enter a target user ID', 'error');
        return;
    }
    
    try {
        logToDashboard(`🚀 LAUNCHING ${actionType.toUpperCase()} automation for @${targetUserId}...`, 'info');
        logToDashboard(`⏱️  Browser will open in headful mode. Do not close it.`, 'info');
        
        const payload = {
            profile_id: parseInt(profileId),
            target_user_id: targetUserId,
            action_type: actionType
        };
        
        // Add like count if it's a like task
        if (actionType === 'like') {
            payload.like_count = parseInt(document.getElementById('like-count')?.value || 10);
        }
        
        const response = await fetch(`${API_BASE_URL}/run-task`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
            timeout: 300000 // 5 minute timeout for automation
        });
        
        const result = await response.json();
        
        if (result.success) {
            const taskResult = result.result;
            if (taskResult.status === 'SUCCESS') {
                logToDashboard(`✓ ${actionType.toUpperCase()} completed successfully!`, 'success');
                
                if (taskResult.action === 'like') {
                    logToDashboard(`✓ Liked ${taskResult.liked_count} videos successfully`, 'success');
                }
            } else if (taskResult.status === 'PARTIAL') {
                logToDashboard(`⚠ ${actionType.toUpperCase()} partially completed`, 'info');
                logToDashboard(`✓ Liked ${taskResult.liked_count} videos`, 'info');
            } else {
                logToDashboard(`✗ ${actionType.toUpperCase()} failed: ${taskResult.error}`, 'error');
            }
        } else {
            logToDashboard(`✗ Error: ${result.message}`, 'error');
        }
        
        // Refresh activity logs
        await loadActivityLogs();
        
    } catch (error) {
        logToDashboard(`✗ Network error: ${error.message}`, 'error');
        console.error('Run task error:', error);
    }
}

async function loadActivityLogs() {
    try {
        const profileId = document.getElementById('profile-select')?.value;
        const url = profileId 
            ? `${API_BASE_URL}/get-activity-logs?profile_id=${profileId}`
            : `${API_BASE_URL}/get-activity-logs`;
        
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            activityLogs = result.logs;
            updateActivityLogsDisplay();
        }
    } catch (error) {
        console.error('Load activity logs error:', error);
    }
}

function updateActivityLogsDisplay() {
    const container = document.getElementById('activity-logs-table');
    if (!container) return;
    
    if (activityLogs.length === 0) {
        container.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-500">No activities recorded yet</td></tr>';
        return;
    }
    
    container.innerHTML = activityLogs.map(log => `
        <tr class="border-b hover:bg-gray-50">
            <td class="p-3 text-sm">${new Date(log.timestamp).toLocaleString()}</td>
            <td class="p-3 text-sm">@${log.target_user_id}</td>
            <td class="p-3 text-sm font-medium">${log.action.toUpperCase()}</td>
            <td class="p-3 text-sm">
                <span class="px-2 py-1 rounded-full text-xs font-semibold ${
                    log.status === 'SUCCESS' 
                        ? 'bg-green-100 text-green-800' 
                        : log.status === 'PARTIAL'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800'
                }">
                    ${log.status}
                </span>
            </td>
            <td class="p-3 text-sm text-gray-600">${log.error_message || '-'}</td>
        </tr>
    `).join('');
}

// ============================================================================
// DASHBOARD LOGGING
// ============================================================================

function logToDashboard(message, type = 'info') {
    const logContainer = document.getElementById('live-logs');
    if (!logContainer) return;
    
    const timestamp = new Date().toLocaleTimeString();
    const colorClass = {
        'error': 'text-red-600 font-semibold',
        'success': 'text-green-600 font-semibold',
        'info': 'text-blue-600',
        'warning': 'text-yellow-600'
    }[type] || 'text-gray-600';
    
    const logEntry = `<p class="${colorClass}"><strong>[${timestamp}]</strong> ${message}</p>`;
    logContainer.innerHTML = logEntry + logContainer.innerHTML;
    
    // Keep only last 50 logs
    const logs = logContainer.querySelectorAll('p');
    if (logs.length > 50) {
        logs[logs.length - 1].remove();
    }
}

// ============================================================================
// UI HELPER FUNCTIONS
// ============================================================================

function clearLogs() {
    const logContainer = document.getElementById('live-logs');
    if (logContainer) {
        logContainer.innerHTML = '<p class="text-gray-400 italic">Logs cleared...</p>';
    }
}
                <span class="status-dot ${acc.status === 'active' ? 'bg-green-500' : 'bg-red-500'}"></span>
                <span class="ml-2 text-sm capitalize">${acc.status}</span>
            </td>
            <td class="p-4 text-sm text-gray-500">${acc.last_used_at ? new Date(acc.last_used_at).toLocaleString() : 'Never'}</td>
            <td class="p-4 text-xs font-mono text-gray-400">${acc.proxy_url || 'None'}</td>
            <td class="p-4 text-right">
                <button onclick="deleteAccount('${acc.id}')" class="text-red-500 hover:text-red-700"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

async function loadTasks() {
    const { data: tasks, error } = await supabaseClient.from('tasks').select('*').order('created_at', { ascending: false }).limit(10);
    if (error) return console.error(error);

    const queue = document.getElementById('task-queue');
    queue.innerHTML = tasks.map(task => `
        <div class="border rounded-lg p-4 bg-gray-50">
            <div class="flex justify-between items-center mb-2">
                <div class="flex items-center space-x-2">
                    <span class="font-bold uppercase text-xs px-2 py-1 rounded ${task.type === 'follow' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}">${task.type}</span>
                    <span class="text-sm font-semibold truncate max-w-xs">${task.target_url}</span>
                </div>
                <span class="text-xs font-bold text-gray-500">${new Date(task.created_at).toLocaleTimeString()}</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2 mb-1">
                <div class="bg-indigo-600 h-2 rounded-full transition-all duration-500" style="width: ${(task.completed_accounts / task.total_accounts) * 100}%"></div>
            </div>
            <div class="flex justify-between text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                <span>Progress: ${task.completed_accounts}/${task.total_accounts}</span>
                <span>Status: ${task.status}</span>
            </div>
        </div>
    `).join('');
}

// --- Account Management ---
async function addAccount() {
    const username = document.getElementById('acc-username').value;
    const session_data = document.getElementById('acc-session').value;
    const proxy_url = document.getElementById('acc-proxy').value;

    try {
        const parsedSession = JSON.parse(session_data);
        const { error } = await supabaseClient.from('tiktok_accounts').insert({
            username,
            session_data: parsedSession,
            proxy_url: proxy_url || null,
            user_id: currentUser.id
        });

        if (error) throw error;
        
        toggleModal('add-account-modal');
        loadAccounts();
        logToDashboard(`Account @${username} added successfully.`, 'success');
    } catch (e) {
        alert("Invalid JSON or database error: " + e.message);
    }
}

async function deleteAccount(id) {
    if (!confirm('Are you sure you want to delete this account?')) return;
    const { error } = await supabaseClient.from('tiktok_accounts').delete().eq('id', id);
    if (error) alert(error.message);
    else loadAccounts();
}

// --- Task Execution Engine ---
async function startBulkTask(type) {
    const targetUrl = document.getElementById(`${type}-target`).value;
    if (!targetUrl) return alert("Please enter a target URL.");

    logToDashboard(`Initializing bulk ${type} task for: ${targetUrl}...`);

    // 1. Initialize task in Supabase
    const { data: taskId, error } = await supabaseClient.rpc('initialize_bulk_task', {
        p_task_type: type,
        p_target_url: targetUrl
    });

    if (error) {
        logToDashboard(`Failed to initialize task: ${error.message}`, 'error');
        return alert(error.message);
    }

    // 2. Fetch accounts to use
    const { data: accounts, error: accError } = await supabaseClient.rpc('get_accounts_for_task', { p_task_id: taskId });
    
    if (accError) return console.error(accError);

    // 3. Start sequential execution with delays (Anti-detection)
    executeTaskSequentially(taskId, accounts, type, targetUrl);
}

async function executeTaskSequentially(taskId, accounts, type, targetUrl) {
    for (const account of accounts) {
        logToDashboard(`[Account @${account.username}] Preparing ${type} action...`);
        
        // Random delay between 3-7 seconds
        const delay = Math.floor(Math.random() * (7000 - 3000 + 1)) + 3000;
        await new Promise(r => setTimeout(r, delay));

        try {
            // SIMULATED TIKTOK ACTION
            // In a production environment, this would call a secure proxy/worker
            // that uses account.session_data and account.proxy_url to make the request.
            const result = await simulateTikTokAction(account, type, targetUrl);
            
            // Record result in Supabase
            await supabaseClient.rpc('record_task_execution', {
                p_task_id: taskId,
                p_account_id: account.id,
                p_status: result.success ? 'success' : 'failed',
                p_error_msg: result.error || null
            });

            if (result.success) {
                logToDashboard(`[Account @${account.username}] ${type} successful! (Delay: ${delay}ms)`, 'success');
            } else {
                logToDashboard(`[Account @${account.username}] ${type} failed: ${result.error}`, 'error');
            }

        } catch (e) {
            await supabaseClient.rpc('record_task_execution', {
                p_task_id: taskId,
                p_account_id: account.id,
                p_status: 'failed',
                p_error_msg: e.message
            });
            logToDashboard(`[Account @${account.username}] Unexpected error: ${e.message}`, 'error');
        }
    }
}

// Human-like Behavior Simulation
async function simulateTikTokAction(account, type, targetUrl) {
    // This is where you'd implement the actual TikTok API logic
    // or call your backend/proxy service.
    
    // Example of header spoofing logic:
    const headers = {
        'User-Agent': account.session_data.user_agent || 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.tiktok.com/',
        'Cookie': Object.entries(account.session_data.cookies || {}).map(([k,v]) => `${k}=${v}`).join('; ')
    };

    console.log(`Executing ${type} on ${targetUrl} with headers:`, headers);

    // For the sake of the panel demo, we return success 90% of the time
    const isSuccess = Math.random() > 0.1;
    return {
        success: isSuccess,
        error: isSuccess ? null : 'Rate limited or session expired'
    };
}

// --- Real-time Listeners ---
function setupRealtimeListeners() {
    supabaseClient.channel('public:tasks')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, payload => {
            loadTasks();
            loadDashboardStats();
        })
        .subscribe();

    supabaseClient.channel('public:task_executions')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'task_executions' }, payload => {
            loadDashboardStats();
        })
        .subscribe();
}

// Start the app
init();
