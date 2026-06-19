// --- Supabase Configuration ---
// Replace these with your actual Supabase project credentials
const SUPABASE_URL = 'https://gpxrdkyuraeuerggwfit.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdweHJka3l1cmFldWVyZ2d3Zml0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4ODQzMzMsImV4cCI6MjA5NzQ2MDMzM30.l9tj22hujgEwgyDhO1LPj7XqWwqicF9lwYzNvBfgZA0';

// Use the global 'supabase' object provided by the CDN
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- State Management ---
let currentUser = null;
let activeTaskExecution = false;

// --- Initialization ---
async function init() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
        currentUser = session.user;
        showMainPanel();
    } else {
        showLoginScreen();
    }

    // Auth state listener
    supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN') {
            currentUser = session.user;
            showMainPanel();
        } else if (event === 'SIGNED_OUT') {
            currentUser = null;
            showLoginScreen();
        }
    });
}

// --- Auth Handlers ---
async function handleLogin() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
}

async function handleLogout() {
    await supabaseClient.auth.signOut();
}

// --- UI Logic ---
function showLoginScreen() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('main-panel').classList.add('hidden');
}

function showMainPanel() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-panel').classList.remove('hidden');
    loadDashboardStats();
    loadAccounts();
    loadTasks();
    setupRealtimeListeners();
}

function showTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
}

function toggleModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.toggle('hidden');
}

function logToDashboard(msg, type = 'info') {
    const logContainer = document.getElementById('live-logs');
    const colorClass = type === 'error' ? 'text-red-500' : type === 'success' ? 'text-green-500' : 'text-gray-600';
    const time = new Date().toLocaleTimeString();
    const logEntry = `<p class="${colorClass}">[${time}] ${msg}</p>`;
    logContainer.innerHTML = logEntry + logContainer.innerHTML;
}

// --- Data Fetching ---
async function loadDashboardStats() {
    const { count: accCount } = await supabaseClient.from('tiktok_accounts').select('*', { count: 'exact', head: true });
    const { count: taskCount } = await supabaseClient.from('tasks').select('*', { count: 'exact', head: true }).eq('status', 'processing');
    const { count: execCount } = await supabaseClient.from('task_executions').select('*', { count: 'exact', head: true });

    document.getElementById('stat-total-accounts').innerText = accCount || 0;
    document.getElementById('stat-active-tasks').innerText = taskCount || 0;
    document.getElementById('stat-total-executions').innerText = execCount || 0;
}

async function loadAccounts() {
    const { data: accounts, error } = await supabaseClient.from('tiktok_accounts').select('*').order('created_at', { ascending: false });
    if (error) return console.error(error);

    const list = document.getElementById('account-list');
    list.innerHTML = accounts.map(acc => `
        <tr class="border-b hover:bg-gray-50">
            <td class="p-4 font-medium">${acc.username}</td>
            <td class="p-4">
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
