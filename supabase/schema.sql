-- =============================================================================
-- Movie Play Drama HD — Production PostgreSQL Schema, RBAC, Immutability & RLS
-- Execute in Supabase SQL Editor. Never expose SUPABASE_SERVICE_ROLE_KEY client-side.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. User Profiles & RBAC Roles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (
    role IN (
      'viewer','super_admin','video_manager','moderator','payment_manager',
      'vip_manager','ads_manager','sponsor_manager','storage_manager','support','analytics_viewer'
    )
  ),
  permissions TEXT[] NOT NULL DEFAULT '{}',
  avatar_initials TEXT NOT NULL DEFAULT 'U',
  bio TEXT NOT NULL DEFAULT '',
  is_vip BOOLEAN NOT NULL DEFAULT FALSE,
  vip_plan_id TEXT,
  vip_plan_name TEXT,
  vip_expires_at TIMESTAMPTZ,
  money_balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (money_balance_cents >= 0),
  coin_balance INTEGER NOT NULL DEFAULT 0 CHECK (coin_balance >= 0),
  unlocked_ids TEXT[] NOT NULL DEFAULT '{}',
  liked_ids TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RBAC Helper Functions (SECURITY DEFINER avoids infinite recursion in RLS)
CREATE OR REPLACE FUNCTION public.is_any_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND role <> 'viewer'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(perm TEXT, uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid
      AND (role = 'super_admin' OR perm = ANY(permissions))
  );
$$;

-- 2. Categories & Videos (with Crop, Drafts, Soft-Delete Recycle Bin)
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('movie','drama','short')),
  category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  backdrop_url TEXT,
  poster_gradient TEXT,
  thumbnail_crop JSONB DEFAULT '{"aspect":"16:9","focalX":50,"focalY":50,"zoom":1}'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',
  duration_seconds INTEGER NOT NULL DEFAULT 60,
  release_date DATE,
  release_year INTEGER NOT NULL DEFAULT 2025,
  rating NUMERIC(3,1) NOT NULL DEFAULT 8.5,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  studio_name TEXT NOT NULL DEFAULT 'Movie Play Originals',
  cast_list TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_vip BOOLEAN NOT NULL DEFAULT FALSE,
  coin_price INTEGER NOT NULL DEFAULT 0 CHECK (coin_price >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  linked_drama_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.video_drafts (
  id TEXT PRIMARY KEY,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_video_id TEXT REFERENCES public.videos(id) ON DELETE SET NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.seasons (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.episodes (
  id TEXT PRIMARY KEY,
  season_id TEXT NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  synopsis TEXT NOT NULL DEFAULT '',
  duration_seconds INTEGER NOT NULL DEFAULT 2700,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  is_vip BOOLEAN NOT NULL DEFAULT FALSE,
  coin_price INTEGER NOT NULL DEFAULT 0 CHECK (coin_price >= 0)
);

-- 3. Storage Manager & Playback Errors
CREATE TABLE IF NOT EXISTS public.video_sources (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  episode_id TEXT REFERENCES public.episodes(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('direct','hls','google_drive','terabox','embed')),
  url TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','degraded','disabled','broken')),
  error_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  last_error TEXT,
  last_error_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.playback_errors (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  episode_id TEXT,
  source_id TEXT,
  source_label TEXT NOT NULL,
  provider TEXT NOT NULL,
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Comments, Watch History, Playlists
CREATE TABLE IF NOT EXISTS public.comments (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_initials TEXT NOT NULL,
  author_is_vip BOOLEAN NOT NULL DEFAULT FALSE,
  text TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.watch_history (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  episode_id TEXT,
  progress_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.playlists (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.playlist_items (
  playlist_id TEXT NOT NULL REFERENCES public.playlists(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (playlist_id, video_id)
);

-- 5. VIP Plans, Money Wallet Packages, QR Payments & Immutable Ledgers
CREATE TABLE IF NOT EXISTS public.vip_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('monthly','3_month','6_month','12_month','custom')),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  price_cents BIGINT NOT NULL CHECK (price_cents > 0),
  badge TEXT,
  description TEXT NOT NULL DEFAULT '',
  perks TEXT[] NOT NULL DEFAULT '{}',
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.money_topup_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents BIGINT NOT NULL CHECK (price_cents > 0),
  credit_cents BIGINT NOT NULL CHECK (credit_cents > 0),
  bonus_coins INTEGER NOT NULL DEFAULT 0 CHECK (bonus_coins >= 0),
  badge TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.payment_requests (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('vip','wallet_topup')),
  target_id TEXT NOT NULL,
  target_label TEXT NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  reference_code TEXT NOT NULL,
  receipt_image_url TEXT NOT NULL,
  payer_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.money_wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('topup_approved','vip_purchase','coin_conversion','refund')),
  amount_cents BIGINT NOT NULL,
  balance_after_cents BIGINT NOT NULL CHECK (balance_after_cents >= 0),
  description TEXT NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coin_wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('reward','conversion','topup_bonus','episode_unlock','admin_adjustment')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  description TEXT NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coin_reward_claims (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_key TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, reward_key)
);

-- 6. Ads, Sponsors, Notifications, Platform Settings, Audit Logs & Analytics
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  placement TEXT NOT NULL CHECK (placement IN ('home','video_page','pre_roll','mid_roll','post_roll','shorts','custom')),
  custom_placement_key TEXT,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  media_url TEXT,
  destination_url TEXT NOT NULL,
  backup_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 10,
  skip_delay_seconds INTEGER NOT NULL DEFAULT 5,
  frequency_cap_per_day INTEGER NOT NULL DEFAULT 5,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sponsors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  destination_url TEXT NOT NULL,
  backup_url TEXT,
  placements TEXT[] NOT NULL DEFAULT '{}',
  target_video_ids TEXT[] NOT NULL DEFAULT '{}',
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('episode','vip','wallet','coins','sponsor','system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  target_page TEXT,
  target_params JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id TEXT PRIMARY KEY,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  visitor_id TEXT,
  user_id UUID,
  target_id TEXT,
  amount_numeric BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Immutability Triggers (Prevent UPDATE/DELETE on Financial & Audit Ledgers)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Ledger and audit tables are strictly immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_money_tx ON public.money_wallet_transactions;
CREATE TRIGGER trg_immutable_money_tx
  BEFORE UPDATE OR DELETE ON public.money_wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_immutable_coin_tx ON public.coin_wallet_transactions;
CREATE TRIGGER trg_immutable_coin_tx
  BEFORE UPDATE OR DELETE ON public.coin_wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON public.admin_activity_logs;
CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON public.admin_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

-- =============================================================================
-- Atomic Server-Side Payment Approval RPC
-- =============================================================================
CREATE OR REPLACE FUNCTION public.approve_payment_request_atomic(
  p_request_id TEXT,
  p_reviewer_id UUID,
  p_review_note TEXT DEFAULT ''
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req public.payment_requests%ROWTYPE;
  v_user public.profiles%ROWTYPE;
  v_plan public.vip_plans%ROWTYPE;
  v_pkg public.money_topup_packages%ROWTYPE;
  v_new_expiry TIMESTAMPTZ;
  v_new_money BIGINT;
  v_new_coins INTEGER;
BEGIN
  IF NOT public.has_admin_permission('manage_payments', p_reviewer_id)
     AND NOT public.has_admin_permission('manage_vip', p_reviewer_id) THEN
    RAISE EXCEPTION 'Forbidden: insufficient permissions to approve payments';
  END IF;

  SELECT * INTO v_req FROM public.payment_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request not found';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment request has already been processed';
  END IF;

  SELECT * INTO v_user FROM public.profiles WHERE id = v_req.user_id FOR UPDATE;

  IF v_req.type = 'vip' THEN
    SELECT * INTO v_plan FROM public.vip_plans WHERE id = v_req.target_id;
    v_new_expiry := GREATEST(COALESCE(v_user.vip_expires_at, NOW()), NOW())
                    + (COALESCE(v_plan.duration_days, 30) || ' days')::INTERVAL;
    UPDATE public.profiles
      SET is_vip = TRUE,
          vip_plan_id = v_req.target_id,
          vip_plan_name = COALESCE(v_plan.name, v_req.target_label),
          vip_expires_at = v_new_expiry
      WHERE id = v_user.id;
  ELSE
    SELECT * INTO v_pkg FROM public.money_topup_packages WHERE id = v_req.target_id;
    v_new_money := v_user.money_balance_cents + COALESCE(v_pkg.credit_cents, v_req.amount_cents);
    v_new_coins := v_user.coin_balance + COALESCE(v_pkg.bonus_coins, 0);
    UPDATE public.profiles
      SET money_balance_cents = v_new_money,
          coin_balance = v_new_coins
      WHERE id = v_user.id;

    INSERT INTO public.money_wallet_transactions
      (id, user_id, type, amount_cents, balance_after_cents, description, reference_id)
    VALUES
      ('mtx-' || encode(gen_random_bytes(8), 'hex'), v_user.id, 'topup_approved',
       COALESCE(v_pkg.credit_cents, v_req.amount_cents), v_new_money,
       'Approved Money Wallet Top-Up (' || v_req.target_label || ')', v_req.id);

    IF COALESCE(v_pkg.bonus_coins, 0) > 0 THEN
      INSERT INTO public.coin_wallet_transactions
        (id, user_id, type, amount, balance_after, description, reference_id)
      VALUES
        ('ctx-' || encode(gen_random_bytes(8), 'hex'), v_user.id, 'topup_bonus',
         v_pkg.bonus_coins, v_new_coins,
         'Top-Up Bonus Gold Coins (' || v_req.target_label || ')', v_req.id);
    END IF;
  END IF;

  UPDATE public.payment_requests
    SET status = 'approved',
        review_note = COALESCE(p_review_note, ''),
        reviewed_by = p_reviewer_id,
        reviewed_at = NOW()
    WHERE id = v_req.id;

  RETURN jsonb_build_object('ok', TRUE, 'request_id', v_req.id);
END;
$$;

-- =============================================================================
-- Row Level Security (RLS) on All Tables
-- =============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','categories','videos','video_drafts','seasons','episodes','video_sources',
    'playback_errors','comments','watch_history','playlists','playlist_items','vip_plans',
    'money_topup_packages','payment_requests','money_wallet_transactions',
    'coin_wallet_transactions','coin_reward_claims','ad_campaigns','sponsors',
    'notifications','platform_settings','admin_activity_logs','analytics_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- Profiles: users read own profile; role managers read/manage all
CREATE POLICY profiles_read_self ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.has_admin_permission('manage_roles'));
CREATE POLICY profiles_update_self_safe ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND money_balance_cents = (SELECT p.money_balance_cents FROM public.profiles p WHERE p.id = auth.uid())
    AND coin_balance = (SELECT p.coin_balance FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Public Catalog Read; Admin-Only Writes (regular viewers CANNOT upload/publish)
CREATE POLICY categories_public_read ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY categories_admin_write ON public.categories FOR ALL
  USING (public.has_admin_permission('manage_categories'));

CREATE POLICY videos_public_read ON public.videos FOR SELECT
  USING ((is_published = TRUE AND deleted_at IS NULL) OR public.has_admin_permission('manage_videos'));
CREATE POLICY videos_admin_write ON public.videos FOR ALL
  USING (public.has_admin_permission('manage_videos'));

CREATE POLICY drafts_admin_only ON public.video_drafts FOR ALL
  USING (public.has_admin_permission('manage_videos'));

CREATE POLICY seasons_public_read ON public.seasons FOR SELECT USING (TRUE);
CREATE POLICY seasons_admin_write ON public.seasons FOR ALL
  USING (public.has_admin_permission('manage_videos'));

CREATE POLICY episodes_public_read ON public.episodes FOR SELECT USING (TRUE);
CREATE POLICY episodes_admin_write ON public.episodes FOR ALL
  USING (public.has_admin_permission('manage_videos'));

CREATE POLICY sources_public_read ON public.video_sources FOR SELECT
  USING (status <> 'disabled' OR public.has_admin_permission('manage_storage'));
CREATE POLICY sources_admin_write ON public.video_sources FOR ALL
  USING (public.has_admin_permission('manage_storage'));

CREATE POLICY playback_errors_insert_any ON public.playback_errors FOR INSERT WITH CHECK (TRUE);
CREATE POLICY playback_errors_admin_read ON public.playback_errors FOR SELECT
  USING (public.has_admin_permission('manage_storage') OR public.has_admin_permission('view_analytics'));

CREATE POLICY comments_public_read ON public.comments FOR SELECT USING (TRUE);
CREATE POLICY comments_insert_auth ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY comments_delete_owner_or_mod ON public.comments FOR DELETE
  USING (auth.uid() = user_id OR public.has_admin_permission('manage_comments'));

CREATE POLICY history_owner_all ON public.watch_history FOR ALL USING (auth.uid() = user_id);
CREATE POLICY playlists_owner_all ON public.playlists FOR ALL USING (auth.uid() = user_id);
CREATE POLICY playlist_items_owner_all ON public.playlist_items FOR ALL
  USING (EXISTS (SELECT 1 FROM public.playlists pl WHERE pl.id = playlist_id AND pl.user_id = auth.uid()));

CREATE POLICY vip_plans_read ON public.vip_plans FOR SELECT USING (active = TRUE OR public.has_admin_permission('manage_vip'));
CREATE POLICY vip_plans_admin ON public.vip_plans FOR ALL USING (public.has_admin_permission('manage_vip'));

CREATE POLICY packages_read ON public.money_topup_packages FOR SELECT USING (active = TRUE OR public.has_admin_permission('manage_payments'));
CREATE POLICY packages_admin ON public.money_topup_packages FOR ALL USING (public.has_admin_permission('manage_payments'));

CREATE POLICY payment_req_read ON public.payment_requests FOR SELECT
  USING (auth.uid() = user_id OR public.has_admin_permission('manage_payments') OR public.has_admin_permission('manage_vip'));
CREATE POLICY payment_req_insert_own ON public.payment_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY money_tx_read ON public.money_wallet_transactions FOR SELECT
  USING (auth.uid() = user_id OR public.has_admin_permission('manage_payments'));
CREATE POLICY coin_tx_read ON public.coin_wallet_transactions FOR SELECT
  USING (auth.uid() = user_id OR public.has_admin_permission('manage_coins'));
CREATE POLICY reward_claims_read ON public.coin_reward_claims FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY ads_public_read ON public.ad_campaigns FOR SELECT USING (active = TRUE OR public.has_admin_permission('manage_ads'));
CREATE POLICY ads_admin_write ON public.ad_campaigns FOR ALL USING (public.has_admin_permission('manage_ads'));

CREATE POLICY sponsors_public_read ON public.sponsors FOR SELECT USING (active = TRUE OR public.has_admin_permission('manage_sponsors'));
CREATE POLICY sponsors_admin_write ON public.sponsors FOR ALL USING (public.has_admin_permission('manage_sponsors'));

CREATE POLICY notifications_read ON public.notifications FOR SELECT
  USING (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY settings_public_read ON public.platform_settings FOR SELECT USING (TRUE);
CREATE POLICY settings_admin_write ON public.platform_settings FOR ALL USING (public.is_any_admin());

CREATE POLICY audit_logs_read ON public.admin_activity_logs FOR SELECT
  USING (public.has_admin_permission('view_audit_logs'));
CREATE POLICY analytics_admin_read ON public.analytics_events FOR SELECT
  USING (public.has_admin_permission('view_analytics'));

-- =============================================================================
-- Friend Referral Program (Guaranteed-Unique Codes & Immutable Rewards)
-- =============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.referral_records (
  id TEXT PRIMARY KEY,
  referrer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referee_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  referral_code_used TEXT NOT NULL,
  referrer_coins_awarded INTEGER NOT NULL DEFAULT 0 CHECK (referrer_coins_awarded >= 0),
  referee_coins_awarded INTEGER NOT NULL DEFAULT 0 CHECK (referee_coins_awarded >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT no_self_referral CHECK (referrer_user_id <> referee_user_id)
);

CREATE TRIGGER trg_referral_records_immutable
  BEFORE UPDATE OR DELETE ON public.referral_records
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

ALTER TABLE public.referral_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY referral_records_read ON public.referral_records FOR SELECT
  USING (
    auth.uid() = referrer_user_id
    OR auth.uid() = referee_user_id
    OR public.has_admin_permission('manage_coins')
    OR public.has_admin_permission('view_analytics')
  );

-- =============================================================================
-- Server-Only Persistent State Store (Render / Vercel Durable Cloud Persistence)
-- RLS is enabled with ZERO client policies so anon/authenticated browser keys
-- cannot read or write this table; ONLY server-side SUPABASE_SERVICE_ROLE_KEY can.
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.app_state_store (
  key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_state_store ENABLE ROW LEVEL SECURITY;


