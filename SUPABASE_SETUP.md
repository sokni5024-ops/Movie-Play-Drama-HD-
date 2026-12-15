# Movie Play Drama HD — Setup, Security & Deployment Guide (No Cloudflare)

## 1. Required Environment Variables & Credentials

Copy `.env.example` to `.env` (never commit `.env` or put server secrets into `VITE_*` variables).

### Client-Safe Variables (exposed to browser)
| Variable | Purpose | Status if Missing |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL (`https://<ref>.supabase.co`) | App runs in Local Express Server Store mode (`.data/movieplay_store.json`) and displays a notice in Admin Studio. |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase public anonymous key | Supabase Auth / Google OAuth stays disabled until configured. |

### Server-Only Variables (read exclusively by `server.ts`, NEVER sent to browser)
| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL for server-side JWT & database verification |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server-only — never expose in frontend) |
| `SESSION_SECRET` | High-entropy random secret (32+ bytes) used to sign HMAC-SHA256 session tokens |
| `ADMIN_BOOTSTRAP_EMAIL` | Optional pre-configured Super Admin email for automated production boot |
| `ADMIN_BOOTSTRAP_PASSWORD` | Optional strong initial password (10+ chars) paired with `ADMIN_BOOTSTRAP_EMAIL` |
| `PORT` | HTTP server port (defaults to `3000`) |

> **First-Run Super Admin Setup**: If `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` are not set, the very first administrator can claim the Super Admin account once via the **Claim Super Admin** form on the Sign In page (`POST /api/auth/bootstrap-admin`). Once claimed, that bootstrap route permanently locks (`403`).

---

## 2. Supabase PostgreSQL & Row Level Security Setup

1. Create a Supabase project at `https://supabase.com`.
2. Open **SQL Editor** in your Supabase Dashboard and execute the entire `/supabase/schema.sql` script.
   - Provisions all 23 tables: `profiles`, `categories`, `videos`, `video_drafts`, `seasons`, `episodes`, `video_sources`, `playback_errors`, `comments`, `watch_history`, `playlists`, `playlist_items`, `vip_plans`, `money_topup_packages`, `payment_requests`, `money_wallet_transactions`, `coin_wallet_transactions`, `coin_reward_claims`, `ad_campaigns`, `sponsors`, `notifications`, `platform_settings`, `admin_activity_logs`, and `analytics_events`.
   - Enforces **Row Level Security (RLS)** on every table so regular viewers can never publish public videos, read other users' private receipts/transactions, or alter admin settings.
   - Installs PostgreSQL **immutability triggers** (`prevent_ledger_mutation`) that block `UPDATE` and `DELETE` on `money_wallet_transactions`, `coin_wallet_transactions`, and `admin_activity_logs`.
   - Installs the atomic server-side RPC `approve_payment_request_atomic(...)` for race-safe VIP activation and Money Wallet crediting.
3. **Google OAuth Setup** (optional):
   - In Supabase Dashboard → **Authentication → Providers → Google**, enter your Google Cloud OAuth Client ID & Secret.
   - Add your deployed domain URL (e.g. `https://your-domain.com`) to **Authentication → URL Configuration → Site URL & Redirect URLs**.
4. **Assigning Admin Roles**:
   - Sign in as Super Admin, open **Admin Studio → Roles, Support & Moderation**, and assign any of the 10 admin roles (`Super Admin`, `Video Manager`, `Moderator`, `Payment Manager`, `VIP Manager`, `Ads Manager`, `Sponsor Manager`, `Storage Manager`, `Support`, `Analytics Viewer`) by registered email or user ID with customizable granular permissions.

---

## 3. Production Deployment (Without Cloudflare)

This application runs as a unified Node.js + Express server (`server.ts`) that serves both the `/api/*` backend and the compiled Vite frontend (`dist/`) on a single port (`3000` by default). **No Cloudflare services are used or required.**

### Option A: Render / Railway / Fly.io / Google Cloud Run / Vercel
1. Build command:
   ```bash
   npm ci && npm run build
   ```
2. Start command (Render / Railway / Cloud Run):
   ```bash
   npm start
   ```
   (`package.json` runs `node server.ts` on Node.js 22+.)
3. **Prevent Data Loss & Automatic Logouts on Render/Vercel**:
   Render Free Tier and Vercel serverless containers have ephemeral filesystems that reset on sleep, redeploy, or cold start. To keep all videos, users, QR settings, wallet balances, and login sessions permanently:
   - Run `/supabase/schema.sql` (or the 6-line `public.app_state_store` SQL snippet shown in **Admin Studio → Roles & Support → Cloud DB & Backup**) in Supabase SQL Editor.
   - Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SESSION_SECRET` (32+ random characters) in your Render/Vercel Environment Variables.
   - Optionally set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Google Sign-In.
   - Once connected, `server.ts` automatically hydrates and flushes all platform data to Supabase (`public.app_state_store`) and keeps 30-day `HttpOnly; Secure; SameSite=None; Partitioned` sessions active across restarts.

### Option B: Linux VPS (Ubuntu / Debian) + Nginx + Let's Encrypt
1. Install Node.js 22 LTS and Nginx.
2. Build the frontend bundle:
   ```bash
   npm ci
   npm run build
   ```
3. Run the server with `systemd` or `pm2`:
   ```bash
   NODE_ENV=production PORT=3000 node server.ts
   ```
4. Proxy HTTPS traffic directly with Nginx + Certbot (Let's Encrypt):
   ```nginx
   server {
     listen 443 ssl http2;
     server_name your-domain.com;

     ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

     client_max_body_size 5m;

     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
     }
   }
   ```
