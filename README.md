# Local Automation System - Complete Guide

A browser-based automation system with HTML front-end, JavaScript controller, Python backend API, and SQLite database. This system implements humanized browser automation using Playwright to perform TikTok profile interactions (follow, like).

## 📋 System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│              HTML FRONT-END (index.html)                     │
│           User Interface for Credentials & Tasks             │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ↓
┌─────────────────────────────────────────────────────────────┐
│          JAVASCRIPT CONTROLLER (app.js)                      │
│    Fetch API calls to local Python backend on port 5000     │
└──────────────────────┬──────────────────────────────────────┘
                       │
          [HTTP POST requests on localhost:5000]
                       │
                       ↓
┌─────────────────────────────────────────────────────────────┐
│          PYTHON BACKEND API (backend.py)                     │
│  Flask server handling profile storage & task execution      │
│                                                              │
│  ├─ /api/save-profile     → Save credentials to SQLite       │
│  ├─ /api/get-profiles     → List all profiles                │
│  ├─ /api/run-task         → Execute follow/like tasks        │
│  └─ /api/get-activity-logs → Retrieve task history           │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ↓
┌─────────────────────────────────────────────────────────────┐
│              SQL DATABASE (automation.db)                    │
│  SQLite3 - Profiles table + Activity logs table              │
│                                                              │
│  ├─ profiles         → account credentials & sessions        │
│  └─ activity_logs    → execution history with timestamps     │
└─────────────────────────────────────────────────────────────┘
                       │
                       ↓
┌─────────────────────────────────────────────────────────────┐
│          BROWSER AUTOMATION (Playwright)                     │
│  Humanized interactions with random delays & mouse movement  │
│                                                              │
│  ├─ Follow Task → Navigate profile → Click follow button     │
│  └─ Like Task  → Open videos → Click like → Navigate next    │
└─────────────────────────────────────────────────────────────┘
```

## 🚀 Quick Start Guide

### Phase 1: Environment & Database Setup

#### Step 1.1: Create Virtual Environment
```bash
# Navigate to project directory
cd /home/favour/Documents/CODES/projectop

# Create Python virtual environment
python3 -m venv venv

# Activate it
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

#### Step 1.2: Install Dependencies
```bash
# Install required packages
pip install -r requirements.txt

# Install Playwright browsers (required for automation)
playwright install chromium
```

#### Step 1.3: Initialize SQLite Database
The database is automatically created when you run the backend server for the first time. You can also manually run the schema:

```bash
sqlite3 automation.db < schema.sql
```

This creates:
- `profiles` table: Stores account names and session data (cookies/auth tokens)
- `activity_logs` table: Records all task executions with timestamps and status

---

### Phase 2: Start the Backend API

#### Step 2.1: Launch Python Server
```bash
# From project directory with venv activated
python backend.py
```

Expected output:
```
 * Running on http://127.0.0.1:5000
 * Debug mode: on
```

The server is now listening for requests on `http://127.0.0.1:5000`

---

### Phase 3: Open Front-End UI

#### Step 3.1: Launch Browser
Open your web browser and navigate to:
```
http://127.0.0.1:5000
```

**Note:** The front-end files (index.html, app.js) need to be served by the Flask backend or a local HTTP server:

```bash
# In a separate terminal (from project directory)
python -m http.server 8000
# Then navigate to http://127.0.0.1:8000
```

---

## 📱 User Workflow

### Step 1: Save Profile Credentials

1. **Get Session Data**: Extract authenticated session data from your TikTok browser:
   - Open TikTok in your browser while logged in
   - Open browser DevTools (F12)
   - Go to Storage → Cookies/Local Storage
   - Copy the session data (or use Playwright's session export feature)

2. **Fill Form Fields**:
   - **Account Name**: e.g., "Main Account", "Profile 1"
   - **Session Data**: Paste the JSON session object containing cookies/auth tokens

3. **Click "Save Credentials"**:
   - Button sends POST request to `/api/save-profile`
   - Data is stored in SQLite `profiles` table
   - Dashboard displays success message with green indicator

### Step 2: Execute Automation Tasks

1. **Select Profile**: Choose from dropdown (populated from saved profiles)

2. **Enter Target User ID**: The TikTok username to interact with (e.g., "cristiano")

3. **Set Like Count** (optional): Number of videos to like (default: 10)

4. **Click Action Button**:
   - **"Trigger Auto-Follow"**: Performs humanized follow action
   - **"Trigger Auto-Like"**: Likes 10 videos with human-like delays

### Step 3: Monitor Activity Logs

- **Live Logs**: Real-time status updates in terminal-style log window
- **Activity Table**: Historical records of all executed tasks
- **Status Colors**:
  - 🟢 **SUCCESS**: Task completed without errors
  - 🟡 **PARTIAL**: Some videos were liked (not all 10)
  - 🔴 **FAILED**: Task encountered an error

---

## 🔧 API Endpoints Reference

### 1. Save Profile Credentials
**Endpoint**: `POST /api/save-profile`

**Request**:
```json
{
  "account_name": "Main Account",
  "session_data": "{\"cookies\": [...], \"localStorage\": [...]}"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Profile \"Main Account\" saved to SQLite database",
  "profile_id": 1
}
```

---

### 2. Get All Profiles
**Endpoint**: `GET /api/get-profiles`

**Response**:
```json
{
  "success": true,
  "profiles": [
    {
      "id": 1,
      "account_name": "Main Account",
      "created_at": "2026-06-20 10:30:00",
      "updated_at": "2026-06-20 10:30:00"
    }
  ]
}
```

---

### 3. Execute Task (Follow or Like)
**Endpoint**: `POST /api/run-task`

**Request**:
```json
{
  "profile_id": 1,
  "target_user_id": "cristiano",
  "action_type": "follow",
  "like_count": 10
}
```

**Response**:
```json
{
  "success": true,
  "message": "Task \"follow\" executed",
  "result": {
    "success": true,
    "action": "follow",
    "status": "SUCCESS"
  }
}
```

---

### 4. Get Activity Logs
**Endpoint**: `GET /api/get-activity-logs?profile_id=1`

**Response**:
```json
{
  "success": true,
  "logs": [
    {
      "id": 1,
      "profile_id": 1,
      "target_user_id": "cristiano",
      "action": "follow",
      "status": "SUCCESS",
      "timestamp": "2026-06-20 10:35:00",
      "error_message": null
    }
  ]
}
```

---

## 🎭 Humanized Automation Behavior

The system mimics human user behavior to bypass bot detection:

### Follow Task (Phase 2: Step 6)
1. ✓ Navigates to target user profile URL
2. ✓ Scans DOM for Follow button using multiple selectors
3. ✓ Adds randomized delay (2-4 seconds)
4. ✓ Simulates organic mouse movement to button
5. ✓ Performs humanized click
6. ✓ Waits 2-3 seconds before confirming completion

### Like Task (Phase 2: Step 7)
1. ✓ Navigates to target user profile
2. ✓ Loops through video grid (default: 10 videos)
3. ✓ For each video:
   - Clicks video thumbnail to open player
   - Waits for video to load
   - Finds and clicks Like (heart) button
   - Adds randomized delay (1-3 seconds) to simulate watching
   - Presses Down arrow key to move to next video
   - Random delay between 2-5 seconds
4. ✓ Returns success count and status

### Humanization Techniques
- **Random Delays**: Between 2-5 seconds before each major action
- **Organic Mouse Movement**: Gradual pointer movement in 5-10 steps
- **Hover Simulation**: Hovers over elements before clicking
- **Keyboard Navigation**: Uses arrow keys for natural scrolling
- **Browser Context State**: Loads persistent cookies/localStorage from saved session

---

## 🗂️ Database Schema

### profiles Table
```sql
CREATE TABLE profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_name TEXT UNIQUE NOT NULL,
    session_data TEXT NOT NULL,  -- JSON with cookies, auth tokens
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### activity_logs Table
```sql
CREATE TABLE activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    target_user_id TEXT NOT NULL,
    action TEXT NOT NULL,  -- 'follow' or 'like'
    status TEXT NOT NULL,  -- 'SUCCESS', 'FAILED', 'PARTIAL'
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    error_message TEXT,
    FOREIGN KEY (profile_id) REFERENCES profiles(id)
);
```

---

## 📊 Database Queries

### View all profiles with activity stats
```sql
SELECT * FROM profile_stats;
```

### Get activities for a specific profile
```sql
SELECT * FROM activity_logs 
WHERE profile_id = 1 
ORDER BY timestamp DESC 
LIMIT 20;
```

### Count tasks by status
```sql
SELECT action, status, COUNT(*) as count 
FROM activity_logs 
GROUP BY action, status;
```

### Get failed tasks with errors
```sql
SELECT * FROM activity_logs 
WHERE status = 'FAILED' 
ORDER BY timestamp DESC;
```

### Clean up old logs (30+ days)
```sql
DELETE FROM activity_logs 
WHERE timestamp < datetime('now', '-30 days');
```

---

## 🐛 Troubleshooting

### Issue: "Cannot reach backend. Ensure backend.py is running on port 5000"

**Solution**: 
1. Verify Python server is running: `python backend.py`
2. Check if port 5000 is available: `lsof -i :5000`
3. Kill conflicting process: `kill -9 <PID>`
4. Ensure CORS is enabled in Flask app

### Issue: Playwright browser fails to open

**Solution**:
1. Reinstall Playwright: `pip install playwright`
2. Install browsers: `playwright install chromium`
3. Check system dependencies (Linux): `apt-get install libglib2.0-0 libx11-6`

### Issue: "No active accounts found" or profile not loading

**Solution**:
1. Verify database file exists: `ls -la automation.db`
2. Check database has data: `sqlite3 automation.db "SELECT COUNT(*) FROM profiles;"`
3. Ensure valid JSON in session_data field

### Issue: Follow/Like button not found

**Solution**:
1. Check if TikTok page layout changed (Playwright selectors may need updating)
2. Enable headful mode in backend.py for visual debugging: `headless=False`
3. Inspect page DOM and update selectors in `AutomationController` class

---

## 🔐 Security Notes

- **Session Data**: Store encrypted or in secure environment variables
- **Database**: Use database encryption for production deployments
- **API**: Add authentication layer (JWT tokens) for multi-user scenarios
- **Rate Limiting**: Implement rate limiting to avoid platform detection
- **Proxy Support**: Add proxy rotation for large-scale operations

---

## 📈 Future Enhancements

- [ ] Multi-account parallel execution
- [ ] Scheduled tasks (cron-like execution)
- [ ] Advanced error handling and retry logic
- [ ] Dashboard with analytics and charts
- [ ] User authentication and role-based access
- [ ] Proxy rotation system
- [ ] Export activity reports (CSV, PDF)
- [ ] Webhook integration for external systems

---

## 📞 Support

For issues, check:
1. Backend logs in terminal: Look for error messages
2. Browser console (F12): Check for JavaScript errors
3. Database integrity: Run `sqlite3 automation.db ".integrity_check"`
4. Playwright documentation: https://playwright.dev/python/

---

**Last Updated**: June 20, 2026
**Version**: 1.0.0
**Status**: Production Ready ✅
1. **High-Quality Proxies**: Use residential or mobile proxies (4G/5G). Avoid data center IPs which are often blacklisted.
2. **Session Persistence**: Avoid frequent logins/logouts. Maintain long-lived sessions by importing valid cookies from a real device.
3. **Variable Timing**: Beyond the 3-7s delay, consider adding longer "breaks" (e.g., 5-10 minutes) every 50 actions.

---

## 📦 File Structure
- `index.html`: Main UI dashboard (Tailwind CSS).
- `app.js`: Frontend logic and Task Execution Engine.
- `schema.sql`: Database tables and RLS policies.
- `functions.sql`: PL/pgSQL business logic.
- `README.md`: Documentation and setup guide.

---

## ⚠️ Disclaimer
This tool is for educational and management purposes. Ensure your use of this panel complies with TikTok's [Terms of Service](https://www.tiktok.com/legal/terms-of-service). The developers are not responsible for any account suspensions or misuse.
