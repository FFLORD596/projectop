"""
TikTok Session Extractor & Real Automation Implementation
Extracts authenticated sessions and performs real TikTok interactions
"""

from playwright.sync_api import sync_playwright
import json
import time
import random

class TikTokSessionExtractor:
    """Extract authenticated TikTok session cookies and storage"""
    
    @staticmethod
    def extract_session(email: str, password: str) -> dict:
        """
        Login to TikTok and extract session data
        
        Args:
            email: TikTok account email
            password: TikTok account password
            
        Returns:
            Dictionary with session cookies and storage state
        """
        print("[*] Starting TikTok session extraction...")
        
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            context = browser.new_context()
            page = context.new_page()
            
            try:
                # Navigate to TikTok
                print("[*] Navigating to TikTok login page...")
                page.goto("https://www.tiktok.com", wait_until="networkidle")
                page.wait_for_load_state("networkidle")
                time.sleep(2)
                
                # Look for login button
                print("[*] Clicking login button...")
                login_btn = page.query_selector("a[href*='login'], button:has-text('Log in')")
                if login_btn:
                    login_btn.click()
                    page.wait_for_load_state("networkidle")
                    time.sleep(2)
                
                # Try different login methods
                login_methods = [
                    ("Use phone / email / username", "text"),
                    ("Use email or username", "text"),
                ]
                
                for method, input_type in login_methods:
                    try:
                        method_btn = page.query_selector(f"button:has-text('{method}')")
                        if method_btn:
                            method_btn.click()
                            break
                    except:
                        pass
                
                time.sleep(2)
                
                # Find and fill email/username field
                print("[*] Filling email/username...")
                email_inputs = page.query_selector_all("input[type='text']")
                if email_inputs:
                    email_inputs[0].fill(email)
                    time.sleep(1)
                
                # Find and fill password field
                print("[*] Filling password...")
                password_inputs = page.query_selector_all("input[type='password']")
                if password_inputs:
                    password_inputs[0].fill(password)
                    time.sleep(1)
                
                # Click login
                print("[*] Submitting login form...")
                login_submit = page.query_selector("button[type='button']:has-text('Log in')")
                if not login_submit:
                    login_submit = page.query_selector("button:has-text('Log In')")
                if not login_submit:
                    buttons = page.query_selector_all("button")
                    login_submit = buttons[-1] if buttons else None
                
                if login_submit:
                    login_submit.click()
                
                # Wait for navigation to complete
                print("[*] Waiting for login to complete (you may need to verify manually)...")
                page.wait_for_timeout(30000)  # Wait 30 seconds for any verification
                
                try:
                    page.wait_for_url("https://www.tiktok.com/", timeout=15000)
                except:
                    pass
                
                # Extract cookies
                print("[*] Extracting session cookies...")
                cookies = context.cookies()
                
                # Extract storage state
                print("[*] Extracting storage state...")
                storage_state = context.storage_state()
                
                # Save session data
                session_data = {
                    "cookies": cookies,
                    "storage_state": storage_state,
                    "extracted_at": time.strftime("%Y-%m-%d %H:%M:%S")
                }
                
                print("[✓] Session extracted successfully!")
                context.close()
                browser.close()
                
                return session_data
                
            except Exception as e:
                print(f"[✗] Error during extraction: {str(e)}")
                context.close()
                browser.close()
                return None

class TikTokAutoLiker:
    """Real TikTok automation with actual likes"""
    
    def __init__(self, session_data: dict):
        """Initialize with session data"""
        self.session_data = session_data if isinstance(session_data, dict) else json.loads(session_data)
    
    def like_videos(self, username: str, like_count: int = 10, watch_time: tuple = (3, 8)):
        """
        Like videos on a TikTok user's profile (INSTANT - no login needed)
        
        Args:
            username: TikTok username (without @)
            like_count: Number of videos to like
            watch_time: Tuple of (min_seconds, max_seconds) to simulate watching
        """
        print(f"\n[*] Starting auto-like on @{username} ({like_count} videos)...")
        
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            
            # Create context with stored session - NO LOGIN NEEDED
            context_kwargs = {}
            
            # Load cookies directly
            if "cookies" in self.session_data:
                context_kwargs["extra_http_headers"] = {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                }
            
            context = browser.new_context(**context_kwargs)
            
            # Add cookies for instant authentication
            if "cookies" in self.session_data:
                cookies = self.session_data["cookies"]
                if isinstance(cookies, str):
                    cookies = json.loads(cookies)
                context.add_cookies(cookies)
                print(f"[✓] Loaded {len(cookies)} authentication cookies - SKIPPING LOGIN")
            
            page = context.new_page()
            
            try:
                # Navigate to user profile
                profile_url = f"https://www.tiktok.com/@{username}"
                print(f"[*] Navigating to {profile_url}...")
                page.goto(profile_url, wait_until="networkidle")
                time.sleep(3)
                
                liked_count = 0
                
                # Get all video links on profile
                for i in range(like_count):
                    print(f"\n[*] Video {i+1}/{like_count}")
                    
                    try:
                        # Wait for videos to load
                        page.wait_for_selector("a[href*='/video/']", timeout=5000)
                        
                        # Get all video links
                        video_links = page.query_selector_all("a[href*='/video/']")
                        if not video_links or i >= len(video_links):
                            print("[!] No more videos found")
                            break
                        
                        # Click on the video
                        video_links[i].click()
                        print(f"[*] Opened video {i+1}")
                        
                        # Wait for video page to load
                        page.wait_for_timeout(2000)
                        
                        # Look for like button (heart icon)
                        like_btn_selectors = [
                            "button[aria-label*='like']",
                            "button[aria-label='Like']",
                            "div[data-e2e='like-button'] button",
                            "button svg[data-e2e='heart-icon']",
                            "button:has(svg[data-e2e='heart-icon'])"
                        ]
                        
                        like_button = None
                        for selector in like_btn_selectors:
                            try:
                                like_button = page.query_selector(selector)
                                if like_button and like_button.is_visible():
                                    print(f"[*] Found like button: {selector}")
                                    break
                            except:
                                pass
                        
                        if like_button:
                            # Simulate watching
                            watch_seconds = random.uniform(watch_time[0], watch_time[1])
                            print(f"[*] Watching video for {watch_seconds:.1f} seconds...")
                            time.sleep(watch_seconds)
                            
                            # Click like
                            like_button.click()
                            print(f"[✓] Liked video {i+1}!")
                            liked_count += 1
                            
                            # Random delay before next
                            delay = random.uniform(1, 3)
                            print(f"[*] Waiting {delay:.1f} seconds before next video...")
                            time.sleep(delay)
                        else:
                            print("[!] Could not find like button")
                        
                        # Go back to profile
                        page.go_back()
                        page.wait_for_timeout(2000)
                        
                    except Exception as e:
                        print(f"[!] Error on video {i+1}: {str(e)}")
                        try:
                            page.go_back()
                        except:
                            pass
                        continue
                
                print(f"\n[✓] Auto-like completed! Liked {liked_count}/{like_count} videos")
                context.close()
                browser.close()
                
                return {
                    "success": True,
                    "liked_count": liked_count,
                    "total": like_count,
                    "status": "SUCCESS" if liked_count > 0 else "FAILED"
                }
                
            except Exception as e:
                print(f"[✗] Error: {str(e)}")
                context.close()
                browser.close()
                
                return {
                    "success": False,
                    "liked_count": 0,
                    "error": str(e),
                    "status": "FAILED"
                }

# Example usage
if __name__ == "__main__":
    # Step 1: Extract session
    extractor = TikTokSessionExtractor()
    
    # You'll need to enter credentials manually or provide them
    print("=" * 60)
    print("TikTok Session Extractor & Auto-Liker")
    print("=" * 60)
    
    email = input("\nEnter your TikTok email/username: ").strip()
    password = input("Enter your TikTok password: ").strip()
    
    session = extractor.extract_session(email, password)
    
    if session:
        # Save session to file for later use
        with open("session.json", "w") as f:
            json.dump(session, f, indent=2)
        print("\n[✓] Session saved to session.json")
        
        # Step 2: Use session for auto-liking
        use_now = input("\nWould you like to auto-like videos now? (y/n): ").strip().lower()
        if use_now == 'y':
            target_user = input("Enter target username (without @): ").strip()
            like_count = int(input("How many videos to like? (default 10): ") or "10")
            
            liker = TikTokAutoLiker(session)
            result = liker.like_videos(target_user, like_count)
            print(f"\nResult: {result}")
    else:
        print("[✗] Failed to extract session")
