"""
Local Automation Backend API - Flask Server
Handles profile management, task execution, and browser automation with Playwright
"""

from flask import Flask, request, jsonify, render_template, send_from_directory
from flask_cors import CORS
import sqlite3
import json
from datetime import datetime
import random
import time
from pathlib import Path
import logging
from playwright.sync_api import sync_playwright
import threading
import queue
from tiktok_automation import TikTokAutoLiker, TikTokSessionExtractor

# ============================================================================
# CONFIGURATION
# ============================================================================
app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

DATABASE_PATH = Path(__file__).parent / 'automation.db'
LOG_FORMAT = '%(asctime)s - %(levelname)s - %(message)s'
logging.basicConfig(level=logging.DEBUG, format=LOG_FORMAT)
logger = logging.getLogger(__name__)

# Task execution queue for background processing
task_queue = queue.Queue()

# ============================================================================
# DATABASE INITIALIZATION & MANAGEMENT
# ============================================================================

def init_database():
    """Initialize SQLite database with schema"""
    conn = sqlite3.connect(DATABASE_PATH)
    cursor = conn.cursor()
    
    # Profiles/Accounts Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_name TEXT UNIQUE NOT NULL,
            session_data TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Activity Logs Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL,
            target_user_id TEXT NOT NULL,
            action TEXT NOT NULL,
            status TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            error_message TEXT,
            FOREIGN KEY (profile_id) REFERENCES profiles(id)
        )
    ''')
    
    conn.commit()
    conn.close()
    logger.info("Database initialized successfully")

def get_db_connection():
    """Get a database connection"""
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

# ============================================================================
# PROFILE MANAGEMENT ENDPOINTS (Phase 2: Step 3)
# ============================================================================

@app.route('/api/extract-session', methods=['POST'])
def extract_session():
    """
    Extract TikTok session by logging in with credentials
    Payload: { email, password }
    """
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return jsonify({
                'success': False,
                'message': 'Missing email or password'
            }), 400
        
        logger.info(f"Extracting session for: {email}")
        
        extractor = TikTokSessionExtractor()
        session_data = extractor.extract_session(email, password)
        
        if session_data:
            logger.info("Session extracted successfully")
            return jsonify({
                'success': True,
                'message': 'Session extracted successfully',
                'session_data': session_data
            }), 200
        else:
            return jsonify({
                'success': False,
                'message': 'Failed to extract session. Check credentials.'
            }), 400
    
    except Exception as e:
        logger.error(f"Error extracting session: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/save-profile', methods=['POST'])
def save_profile():
    """
    Save profile with session data (no login required - direct import)
    Accepts JSON payload with account name and pre-extracted session data
    """
    try:
        data = request.get_json()
        account_name = data.get('account_name')
        session_data = data.get('session_data')
        
        if not account_name or not session_data:
            return jsonify({
                'success': False,
                'message': 'Missing account_name or session_data'
            }), 400
        
        # Ensure session_data is valid JSON
        if isinstance(session_data, str):
            try:
                session_data = json.loads(session_data)
            except json.JSONDecodeError:
                return jsonify({
                    'success': False,
                    'message': 'Invalid JSON in session_data'
                }), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Insert or update profile
        cursor.execute('''
            INSERT OR REPLACE INTO profiles (account_name, session_data, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
        ''', (account_name, json.dumps(session_data)))
        
        conn.commit()
        profile_id = cursor.lastrowid
        conn.close()
        
        logger.info(f"Profile '{account_name}' saved successfully")
        
        return jsonify({
            'success': True,
            'message': f'✓ Profile "{account_name}" saved! Ready to automate.',
            'profile_id': profile_id
        }), 200
        
    except Exception as e:
        logger.error(f"Error saving profile: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/import-session-from-browser', methods=['POST'])
def import_session_from_browser():
    """
    Quick import: Extract session from current browser automatically
    User must be logged into TikTok in the browser
    """
    try:
        data = request.get_json()
        account_name = data.get('account_name', 'Imported Account')
        
        logger.info(f"Starting quick session import for: {account_name}")
        
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            context = browser.new_context()
            page = context.new_page()
            
            # Navigate to TikTok to trigger cookie capture
            page.goto("https://www.tiktok.com/", wait_until="networkidle")
            time.sleep(3)
            
            # Extract cookies and storage
            cookies = context.cookies()
            storage_state = context.storage_state()
            
            context.close()
            browser.close()
            
            session_data = {
                "cookies": cookies,
                "storage_state": storage_state,
                "extracted_at": time.strftime("%Y-%m-%d %H:%M:%S")
            }
            
            # Save directly
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute('''
                INSERT OR REPLACE INTO profiles (account_name, session_data, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            ''', (account_name, json.dumps(session_data)))
            conn.commit()
            profile_id = cursor.lastrowid
            conn.close()
            
            logger.info(f"Session imported successfully for: {account_name}")
            
            return jsonify({
                'success': True,
                'message': f'Session imported from browser for "{account_name}"',
                'profile_id': profile_id
            }), 200
    
    except Exception as e:
        logger.error(f"Error importing session: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/get-profiles', methods=['GET'])
def get_profiles():
    """Retrieve all saved profiles"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT id, account_name, created_at, updated_at FROM profiles')
        profiles = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify({
            'success': True,
            'profiles': profiles
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching profiles: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/login-with-credentials', methods=['POST'])
def login_with_credentials():
    """
    Email/Password Login Mode: Full login workflow with credentials
    Payload: { email, password, account_name }
    Returns: username and saves session to database
    """
    try:
        data = request.get_json()
        email = data.get('email', '').strip()
        password = data.get('password', '').strip()
        account_name = data.get('account_name', '').strip()
        
        if not email or not password:
            return jsonify({
                'success': False,
                'message': 'Please provide email and password'
            }), 400
        
        if not account_name:
            return jsonify({
                'success': False,
                'message': 'Please provide an account name'
            }), 400
        
        logger.info(f"Attempting login for: {email} (account: {account_name})")
        
        # Use TikTokSessionExtractor to login and extract session
        extractor = TikTokSessionExtractor()
        session_data = extractor.extract_session(email, password)
        
        if not session_data:
            return jsonify({
                'success': False,
                'message': 'Login failed. Please check your email and password.',
                'details': 'Credentials may be incorrect or account may require additional verification.'
            }), 400
        
        # Extract username from session or use default
        username = email.split('@')[0] if '@' in email else email
        
        # Save profile to database
        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            
            session_json = json.dumps(session_data) if not isinstance(session_data, str) else session_data
            
            cursor.execute('''
                INSERT OR REPLACE INTO profiles (account_name, session_data, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            ''', (account_name, session_json))
            
            profile_id = cursor.lastrowid
            conn.commit()
            conn.close()
            
            logger.info(f"Profile saved: {account_name} (ID: {profile_id})")
            
            return jsonify({
                'success': True,
                'message': f'Successfully logged in and saved as {account_name}',
                'profile_id': profile_id,
                'username': username,
                'account_name': account_name
            }), 200
        
        except Exception as db_error:
            logger.error(f"Database error: {str(db_error)}")
            return jsonify({
                'success': False,
                'message': 'Login successful but failed to save profile',
                'details': str(db_error)
            }), 500
    
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Login error: {str(e)}',
            'details': 'An unexpected error occurred during login'
        }), 500

@app.route('/api/auto-login-from-url', methods=['POST'])
def auto_login_from_url():
    """
    ULTRA FAST MODE: Just paste profile URL, we handle everything
    Payload: { profile_url, auto_like_count (optional) }
    """
    try:
        data = request.get_json()
        profile_url = data.get('profile_url', '').strip()
        auto_like_count = data.get('auto_like_count', 10)
        
        if not profile_url:
            return jsonify({
                'success': False,
                'message': 'Please paste a TikTok profile URL'
            }), 400
        
        # Extract username from URL
        import re
        match = re.search(r'tiktok\.com/@([a-zA-Z0-9_.-]+)', profile_url)
        if not match:
            return jsonify({
                'success': False,
                'message': 'Invalid TikTok URL format. Use: https://www.tiktok.com/@username'
            }), 400
        
        username = match.group(1)
        logger.info(f"🚀 AUTO-LOGIN MODE: Opening profile @{username}")
        
        # Open browser and navigate to profile
        with sync_playwright() as p:
            # Launch with headed browser to inherit system Chrome session
            browser = p.chromium.launch(
                headless=False,
                args=[
                    '--disable-blink-features=AutomationControlled',
                    '--disable-web-resources',
                ]
            )
            
            context = browser.new_context()
            page = context.new_page()
            
            try:
                logger.info(f"Navigating to {profile_url}")
                page.goto(profile_url, wait_until='networkidle', timeout=30000)
                
                # Wait for page to fully load
                page.wait_for_timeout(3000)
                
                # Extract cookies (will have auth if user logged in system Chrome)
                cookies = context.cookies()
                
                if not cookies:
                    context.close()
                    browser.close()
                    return jsonify({
                        'success': False,
                        'message': '✗ No cookies found. Make sure you\'re logged into TikTok in your browser.'
                    }), 400
                
                logger.info(f"✓ Found {len(cookies)} cookies")
                
                # Save session to database
                session_data = {
                    "cookies": cookies,
                    "instant_mode": True,
                    "extracted_from_url": profile_url,
                    "username": username,
                    "imported_at": datetime.now().isoformat()
                }
                
                conn = get_db_connection()
                cursor = conn.cursor()
                cursor.execute('''
                    INSERT OR REPLACE INTO profiles (account_name, session_data, updated_at)
                    VALUES (?, ?, CURRENT_TIMESTAMP)
                ''', (username, json.dumps(session_data)))
                conn.commit()
                profile_id = cursor.lastrowid
                conn.close()
                
                logger.info(f"✓ Session saved for @{username}")
                
                # Now run auto-like if requested
                if auto_like_count > 0:
                    logger.info(f"🚀 Starting AUTO-LIKE: {auto_like_count} videos")
                    
                    try:
                        liker = TikTokAutoLiker(session_data)
                        like_result = liker.like_videos(username, auto_like_count)
                        
                        # Log the activity
                        conn = get_db_connection()
                        cursor = conn.cursor()
                        cursor.execute('''
                            INSERT INTO activity_logs (profile_id, target_user_id, action, status, error_message)
                            VALUES (?, ?, ?, ?, ?)
                        ''', (profile_id, username, 'like', like_result.get('status', 'FAILED'), like_result.get('error')))
                        conn.commit()
                        conn.close()
                        
                        context.close()
                        browser.close()
                        
                        return jsonify({
                            'success': True,
                            'message': f'✓ AUTO-LOGIN & AUTO-LIKE COMPLETE',
                            'profile_id': profile_id,
                            'username': username,
                            'result': like_result
                        }), 200
                    
                    except Exception as e:
                        logger.error(f"Error during auto-like: {str(e)}")
                        context.close()
                        browser.close()
                        
                        return jsonify({
                            'success': False,
                            'message': f'✗ Auto-like failed: {str(e)}'
                        }), 500
                
                context.close()
                browser.close()
                
                return jsonify({
                    'success': True,
                    'message': f'✓ Session loaded for @{username}',
                    'profile_id': profile_id,
                    'username': username
                }), 200
            
            except Exception as e:
                logger.error(f"Error: {str(e)}")
                context.close()
                browser.close()
                
                return jsonify({
                    'success': False,
                    'message': f'✗ Error: {str(e)}'
                }), 500
    
    except Exception as e:
        logger.error(f"Error in auto-login: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/quick-import', methods=['POST'])
def quick_import():
    """
    INSTANT MODE: Paste cookies directly without any login
    Payload: { account_name, cookies_array }
    """
    try:
        data = request.get_json()
        account_name = data.get('account_name', 'Quick Import')
        cookies_array = data.get('cookies')
        
        if not cookies_array:
            return jsonify({
                'success': False,
                'message': 'No cookies provided'
            }), 400
        
        # Handle cookies as either string or array
        if isinstance(cookies_array, str):
            cookies_array = json.loads(cookies_array)
        
        session_data = {
            "cookies": cookies_array,
            "instant_mode": True,
            "imported_at": datetime.now().isoformat()
        }
        
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('''
            INSERT OR REPLACE INTO profiles (account_name, session_data, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
        ''', (account_name, json.dumps(session_data)))
        conn.commit()
        profile_id = cursor.lastrowid
        conn.close()
        
        logger.info(f"✓ INSTANT session imported: {account_name}")
        
        return jsonify({
            'success': True,
            'message': f'✓ INSTANT MODE activated! Profile "{account_name}" ready to automate.',
            'profile_id': profile_id,
            'mode': 'INSTANT'
        }), 200
        
    except Exception as e:
        logger.error(f"Error in quick import: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

# ============================================================================
# BROWSER AUTOMATION LOGIC (Phase 3: Steps 5-7)
# ============================================================================

class AutomationController:
    """Handles real TikTok browser automation tasks"""
    
    def __init__(self, session_data):
        """Initialize with session data"""
        self.session_data = json.loads(session_data) if isinstance(session_data, str) else session_data
    
    def execute_follow_task(self, target_user_id):
        """Execute follow action on TikTok"""
        logger.info(f"Starting FOLLOW task for user: {target_user_id}")
        
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=False)
                context = browser.new_context()
                
                # Add cookies if available
                if "cookies" in self.session_data:
                    context.add_cookies(self.session_data["cookies"])
                
                page = context.new_page()
                
                # Navigate to user profile
                target_url = f"https://www.tiktok.com/@{target_user_id}"
                logger.info(f"Navigating to: {target_url}")
                page.goto(target_url, wait_until='networkidle')
                
                time.sleep(random.uniform(2, 3))
                
                # Find and click follow button
                follow_selectors = [
                    "button[aria-label='Follow']",
                    "button:has-text('Follow')",
                    "div[data-e2e='follow-button'] button",
                ]
                
                for selector in follow_selectors:
                    try:
                        btn = page.query_selector(selector)
                        if btn and btn.is_visible():
                            logger.info(f"Found follow button with selector: {selector}")
                            time.sleep(random.uniform(1, 2))
                            btn.click()
                            time.sleep(random.uniform(2, 3))
                            logger.info("Follow action completed successfully")
                            context.close()
                            browser.close()
                            return {'success': True, 'action': 'follow', 'status': 'SUCCESS'}
                    except Exception as e:
                        logger.debug(f"Selector failed: {selector}")
                        continue
                
                logger.warning("Could not find Follow button")
                context.close()
                browser.close()
                return {'success': False, 'action': 'follow', 'status': 'FAILED', 'error': 'Follow button not found'}
        
        except Exception as e:
            logger.error(f"Follow task error: {str(e)}")
            return {'success': False, 'action': 'follow', 'status': 'FAILED', 'error': str(e)}
    
    def execute_like_task(self, target_user_id, like_count=10):
        """Execute like action on TikTok videos using real automation"""
        logger.info(f"Starting LIKE task for user: {target_user_id} - Liking {like_count} videos")
        
        try:
            liker = TikTokAutoLiker(self.session_data)
            result = liker.like_videos(target_user_id, like_count)
            logger.info(f"Like task completed: {result}")
            return result
        except Exception as e:
            logger.error(f"Like task error: {str(e)}")
            return {'success': False, 'action': 'like', 'status': 'FAILED', 'error': str(e)}

# ============================================================================
# TASK EXECUTION ENDPOINTS (Phase 2: Step 4)
# ============================================================================

@app.route('/api/run-task', methods=['POST'])
def run_task():
    """
    Execute automation task (follow or like)
    Payload: { profile_id, target_user_id, action_type }
    """
    try:
        data = request.get_json()
        profile_id = data.get('profile_id')
        target_user_id = data.get('target_user_id')
        action_type = data.get('action_type')  # 'follow' or 'like'
        
        if not all([profile_id, target_user_id, action_type]):
            return jsonify({
                'success': False,
                'message': 'Missing profile_id, target_user_id, or action_type'
            }), 400
        
        # Fetch profile session data
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT id, session_data FROM profiles WHERE id = ?', (profile_id,))
        profile = cursor.fetchone()
        
        if not profile:
            conn.close()
            return jsonify({
                'success': False,
                'message': 'Profile not found'
            }), 404
        
        session_data = profile['session_data']
        conn.close()
        
        # Execute automation task
        controller = AutomationController(session_data)
        
        if action_type.lower() == 'follow':
            result = controller.execute_follow_task(target_user_id)
        elif action_type.lower() == 'like':
            like_count = data.get('like_count', 10)
            result = controller.execute_like_task(target_user_id, like_count)
        else:
            return jsonify({
                'success': False,
                'message': 'Invalid action_type. Use "follow" or "like"'
            }), 400
        
        # Log execution
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO activity_logs (profile_id, target_user_id, action, status, error_message)
            VALUES (?, ?, ?, ?, ?)
        ''', (profile_id, target_user_id, action_type, result['status'], result.get('error')))
        conn.commit()
        conn.close()
        
        logger.info(f"Task execution logged: {action_type} on {target_user_id} - {result['status']}")
        
        return jsonify({
            'success': result['success'],
            'message': f'Task "{action_type}" executed',
            'result': result
        }), 200
    
    except Exception as e:
        logger.error(f"Error executing task: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

@app.route('/api/get-activity-logs', methods=['GET'])
def get_activity_logs():
    """Retrieve activity logs"""
    try:
        profile_id = request.args.get('profile_id')
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        if profile_id:
            cursor.execute('''
                SELECT * FROM activity_logs 
                WHERE profile_id = ? 
                ORDER BY timestamp DESC 
                LIMIT 50
            ''', (profile_id,))
        else:
            cursor.execute('''
                SELECT * FROM activity_logs 
                ORDER BY timestamp DESC 
                LIMIT 50
            ''')
        
        logs = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify({
            'success': True,
            'logs': logs
        }), 200
    
    except Exception as e:
        logger.error(f"Error fetching logs: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error: {str(e)}'
        }), 500

# ============================================================================
# HEALTH CHECK & INFO
# ============================================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'TikTok Automation Backend',
        'database': DATABASE_PATH.exists()
    }), 200

@app.route('/')
def serve_index():
    """Serve the main HTML UI"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    """Serve static files"""
    return send_from_directory('.', path)

# ============================================================================
# MAIN EXECUTION
# ============================================================================

if __name__ == '__main__':
    init_database()
    logger.info("Starting Automation Backend API on http://127.0.0.1:5000")
    app.run(debug=True, host='127.0.0.1', port=5000)
