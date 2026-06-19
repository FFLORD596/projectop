# TikTok Account Management Panel (Supabase Powered)

A production-ready, centralized control panel for managing multiple TikTok accounts, executing bulk tasks (Follow/Like) with anti-detection mechanisms, and real-time status tracking.

## 🚀 Quick Start

### 1. Supabase Backend Setup
1. Create a new project on [Supabase](https://supabase.com).
2. Go to the **SQL Editor** and run the contents of `schema.sql` to create tables and RLS policies.
3. Run the contents of `functions.sql` to create the necessary PL/pgSQL functions.
4. (Optional) Enable **Google Auth** or use **Email/Password** in the Authentication settings.

### 2. Frontend Configuration
1. Open `app.js`.
2. Replace `SUPABASE_URL` and `SUPABASE_ANON_KEY` with your project credentials found in **Project Settings > API**.

### 3. Deployment
Simply host the `index.html`, `app.js`, and any associated assets on a static hosting service (GitHub Pages, Netlify, Vercel) or run locally using a simple live server.

---

## 🛠 Core Features

### 1. Bulk Automation Engine
- **Sequential Execution**: Tasks are executed one account at a time to prevent IP-based flagging and simultaneous login detection.
- **Randomized Delays**: Implements a 3-7 second jitter between actions to simulate human interaction patterns.
- **Task Queuing**: Managed via Supabase database functions for consistency and auditability.

### 2. Anti-Detection & Safety
- **Header Spoofing**: Each account can store its own `User-Agent` and `Cookies` in the `session_data` JSON field.
- **Proxy Support**: Optional per-account proxy configuration to ensure each TikTok session originates from a unique IP address.
- **Real-time Monitoring**: Real-time status updates via Supabase WebSockets ensure you can see failures or rate limits as they happen.

### 3. Security (RLS)
- All data is protected by Row Level Security (RLS).
- Panel administrators can only see and manage accounts they have added.
- Database functions use `SECURITY DEFINER` to safely update progress while respecting user boundaries.

---

## 📚 TikTok Compliance & Research Insights

### Anti-Bot Mechanisms
- **Device Fingerprinting**: TikTok heavily relies on canvas fingerprinting, WebGL info, and hardware concurrency. The `session_data` field should include consistent device parameters.
- **Rate Limits**: 
  - *Follows*: Generally safe up to 20-30 per hour per account, with a daily cap of ~200.
  - *Likes*: Safe up to 100-200 per hour.
- **Behavioral Analysis**: Sudden spikes in activity from new accounts or accounts with no "scroll" behavior are flagged. It is recommended to use "Warm-up" periods for new accounts.

### Best Practices for Operation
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
