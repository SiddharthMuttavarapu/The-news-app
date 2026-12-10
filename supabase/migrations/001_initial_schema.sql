-- ============================================================================
-- Amrita Vishwa Vidyapeetham (Chennai Campus) — News & Events Platform
-- Migration 001: Core Schema, 4-Tier RBAC RLS, Soft Delete, & Secret Audit Log
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. MASTER CLUBS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  short_code TEXT NOT NULL,
  description TEXT,
  accent_color TEXT NOT NULL DEFAULT '#9E1B32',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. ADMIN PROFILES (4-TIER RBAC)
-- Tier 1: Super Admin (global, manage clubs, invite Tier 2 & 3, Trash, Audit)
-- Tier 2: Core Team Staff (global scope, gated by can_add/can_edit/can_delete)
-- Tier 3: Club Lead (1 assigned club, add/edit/delete + invite Tier 4)
-- Tier 4: Club Sub-Admin (1 assigned club, gated by can_add/can_edit/can_delete)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  tier SMALLINT NOT NULL CHECK (tier IN (1, 2, 3, 4)),
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  can_add BOOLEAN NOT NULL DEFAULT false,
  can_edit BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  invited_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_tier_club_scope_check CHECK (
    (tier IN (1, 2) AND club_id IS NULL)
    OR
    (tier IN (3, 4) AND club_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_admin_profiles_user_id ON public.admin_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_profiles_email ON public.admin_profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_admin_profiles_club_id ON public.admin_profiles(club_id);

-- ----------------------------------------------------------------------------
-- 3. EVENTS TABLE ("EMAIL-THREAD" LIFECYCLE: PART 1 + PART 2)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,

  -- Part 1: Pre-Event ("Before" / Announcement)
  title TEXT NOT NULL,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (
    category IN (
      'Hackathon',
      'Workshop',
      'Cultural',
      'Sports',
      'Tech Talk / Seminar',
      'Competition',
      'Social / Fest'
    )
  ),
  event_date TIMESTAMPTZ NOT NULL,
  registration_deadline TIMESTAMPTZ NOT NULL,
  venue TEXT NOT NULL,
  poster_url TEXT,
  description TEXT NOT NULL,
  registration_url TEXT,

  -- Part 2: Post-Event ("After" / Recap)
  has_recap BOOLEAN NOT NULL DEFAULT false,
  recap_headline TEXT,
  recap_writeup TEXT,
  winners_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  during_photos TEXT[] NOT NULL DEFAULT '{}'::text[],
  after_photos TEXT[] NOT NULL DEFAULT '{}'::text[],
  recap_published_at TIMESTAMPTZ,

  -- Lifecycle & Soft Delete
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_slug ON public.events(slug);
CREATE INDEX IF NOT EXISTS idx_events_club_id ON public.events(club_id);
CREATE INDEX IF NOT EXISTS idx_events_event_date ON public.events(event_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_recap_published ON public.events(has_recap, recap_published_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_not_deleted ON public.events(is_deleted);

-- ----------------------------------------------------------------------------
-- 4. SECRET TIER 1-ONLY AUDIT LOGBOOK
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  invited_by_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  invited_by_name TEXT,
  invited_by_email TEXT,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL CHECK (
    action_type IN (
      'CREATE_EVENT',
      'EDIT_EVENT',
      'ADD_RECAP',
      'SOFT_DELETE_EVENT',
      'RESTORE_EVENT',
      'INVITE_USER',
      'MANAGE_CLUB',
      'CHANGE_PASSWORD'
    )
  ),
  action_summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON public.audit_logs(action_type);

-- ----------------------------------------------------------------------------
-- 5. SECURITY DEFINER HELPER FUNCTIONS FOR RLS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_admin_profile()
RETURNS public.admin_profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.admin_profiles
  WHERE user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_tier1_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
      AND is_active = true
      AND tier = 1
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tier3_lead_for_club(target_club_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
      AND is_active = true
      AND tier = 3
      AND club_id = target_club_id
  );
$$;

CREATE OR REPLACE FUNCTION public.can_admin_event(
  target_club_id UUID,
  required_perm TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me public.admin_profiles;
BEGIN
  SELECT * INTO me
  FROM public.admin_profiles
  WHERE user_id = auth.uid()
    AND is_active = true
  LIMIT 1;

  IF me.id IS NULL THEN
    RETURN false;
  END IF;

  -- Tier 1: Global access across all clubs and permissions
  IF me.tier = 1 THEN
    RETURN true;
  END IF;

  -- Tier 2: Global scope across all clubs, strictly gated by checkboxes
  IF me.tier = 2 THEN
    IF required_perm = 'add' THEN RETURN me.can_add; END IF;
    IF required_perm = 'edit' THEN RETURN me.can_edit; END IF;
    IF required_perm = 'delete' THEN RETURN me.can_delete; END IF;
    RETURN false;
  END IF;

  -- Tier 3: Scoped to assigned club, full add/edit/delete under their club
  IF me.tier = 3 THEN
    RETURN me.club_id = target_club_id;
  END IF;

  -- Tier 4: Scoped to assigned club AND gated by checkboxes
  IF me.tier = 4 THEN
    IF me.club_id IS DISTINCT FROM target_club_id THEN
      RETURN false;
    END IF;
    IF required_perm = 'add' THEN RETURN me.can_add; END IF;
    IF required_perm = 'edit' THEN RETURN me.can_edit; END IF;
    IF required_perm = 'delete' THEN RETURN me.can_delete; END IF;
    RETURN false;
  END IF;

  RETURN false;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. AUTH USER SYNC & UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_profiles_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Link newly created auth.users to pre-created admin_profiles by email
CREATE OR REPLACE FUNCTION public.link_auth_user_to_admin_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.admin_profiles
  SET user_id = NEW.id
  WHERE lower(email) = lower(NEW.email)
    AND user_id IS NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_link_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_link_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.link_auth_user_to_admin_profile();

-- ----------------------------------------------------------------------------
-- 7. TAMPER-PROOF AUTOMATIC AUDIT LOGGING TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_event_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.admin_profiles;
  inviter public.admin_profiles;
  v_action TEXT;
  v_summary TEXT;
BEGIN
  SELECT * INTO actor
  FROM public.admin_profiles
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF actor.id IS NULL AND TG_OP = 'INSERT' AND NEW.created_by IS NOT NULL THEN
    SELECT * INTO actor FROM public.admin_profiles WHERE id = NEW.created_by LIMIT 1;
  ELSIF actor.id IS NULL AND TG_OP = 'UPDATE' AND NEW.updated_by IS NOT NULL THEN
    SELECT * INTO actor FROM public.admin_profiles WHERE id = NEW.updated_by LIMIT 1;
  END IF;

  -- Skip audit log during unauthenticated seed scripts
  IF actor.id IS NULL THEN
    RETURN NEW;
  END IF;

  IF actor.invited_by IS NOT NULL THEN
    SELECT * INTO inviter FROM public.admin_profiles WHERE id = actor.invited_by LIMIT 1;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_action := 'CREATE_EVENT';
    v_summary := 'Created event "' || NEW.title || '"';
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_deleted = false AND NEW.is_deleted = true THEN
      v_action := 'SOFT_DELETE_EVENT';
      v_summary := 'Soft-deleted event "' || NEW.title || '"';
    ELSIF OLD.is_deleted = true AND NEW.is_deleted = false THEN
      v_action := 'RESTORE_EVENT';
      v_summary := 'Restored event "' || NEW.title || '" from Trash';
    ELSIF OLD.has_recap = false AND NEW.has_recap = true THEN
      v_action := 'ADD_RECAP';
      v_summary := 'Published Part 2 Recap for "' || NEW.title || '"';
    ELSE
      v_action := 'EDIT_EVENT';
      v_summary := 'Updated event "' || NEW.title || '"';
    END IF;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_name,
    actor_email,
    invited_by_id,
    invited_by_name,
    invited_by_email,
    club_id,
    event_id,
    action_type,
    action_summary,
    metadata
  ) VALUES (
    actor.id,
    actor.full_name,
    actor.email,
    inviter.id,
    inviter.full_name,
    inviter.email,
    NEW.club_id,
    NEW.id,
    v_action,
    v_summary,
    jsonb_build_object(
      'slug', NEW.slug,
      'has_recap', NEW.has_recap,
      'is_deleted', NEW.is_deleted
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_audit ON public.events;
CREATE TRIGGER trg_events_audit
  AFTER INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.write_event_audit_log();

CREATE OR REPLACE FUNCTION public.write_invite_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.admin_profiles;
  inviter_of_actor public.admin_profiles;
BEGIN
  -- Log invite actions when invited_by is provided
  IF NEW.invited_by IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO actor FROM public.admin_profiles WHERE id = NEW.invited_by LIMIT 1;
  IF actor.id IS NULL THEN
    RETURN NEW;
  END IF;

  IF actor.invited_by IS NOT NULL THEN
    SELECT * INTO inviter_of_actor FROM public.admin_profiles WHERE id = actor.invited_by LIMIT 1;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_name,
    actor_email,
    invited_by_id,
    invited_by_name,
    invited_by_email,
    club_id,
    event_id,
    action_type,
    action_summary,
    metadata
  ) VALUES (
    actor.id,
    actor.full_name,
    actor.email,
    inviter_of_actor.id,
    inviter_of_actor.full_name,
    inviter_of_actor.email,
    NEW.club_id,
    NULL,
    'INVITE_USER',
    'Invited ' || NEW.email || ' as Tier ' || NEW.tier || ' admin',
    jsonb_build_object(
      'invited_email', NEW.email,
      'invited_tier', NEW.tier,
      'can_add', NEW.can_add,
      'can_edit', NEW.can_edit,
      'can_delete', NEW.can_delete
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_invite_audit ON public.admin_profiles;
CREATE TRIGGER trg_admin_invite_audit
  AFTER INSERT ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.write_invite_audit_log();

-- ----------------------------------------------------------------------------
-- 8. ROW-LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- CLUBS: Public read, only Tier 1 can insert/update/delete
DROP POLICY IF EXISTS "Public can read clubs" ON public.clubs;
CREATE POLICY "Public can read clubs"
  ON public.clubs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Tier 1 can manage clubs" ON public.clubs;
CREATE POLICY "Tier 1 can manage clubs"
  ON public.clubs FOR ALL
  USING (public.is_tier1_admin())
  WITH CHECK (public.is_tier1_admin());

-- ADMIN_PROFILES: Strictly private to active admins
-- Users can read their own profile; Tier 1 reads all; Tier 3 reads Tier 4s in their club.
DROP POLICY IF EXISTS "Admins can view relevant profiles" ON public.admin_profiles;
CREATE POLICY "Admins can view relevant profiles"
  ON public.admin_profiles FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.is_tier1_admin()
    OR public.is_tier3_lead_for_club(admin_profiles.club_id)
  );

-- Tier 1 can invite/create Tier 1/2/3/4; Tier 3 can invite/create Tier 4 for their own club
DROP POLICY IF EXISTS "Tier 1 and Tier 3 can invite admins" ON public.admin_profiles;
CREATE POLICY "Tier 1 and Tier 3 can invite admins"
  ON public.admin_profiles FOR INSERT
  WITH CHECK (
    public.is_tier1_admin()
    OR (
      tier = 4
      AND public.is_tier3_lead_for_club(admin_profiles.club_id)
    )
  );

DROP POLICY IF EXISTS "Tier 1 and Tier 3 can update subordinate admins" ON public.admin_profiles;
CREATE POLICY "Tier 1 and Tier 3 can update subordinate admins"
  ON public.admin_profiles FOR UPDATE
  USING (
    public.is_tier1_admin()
    OR (
      tier = 4
      AND public.is_tier3_lead_for_club(admin_profiles.club_id)
    )
  )
  WITH CHECK (
    public.is_tier1_admin()
    OR (
      tier = 4
      AND public.is_tier3_lead_for_club(admin_profiles.club_id)
    )
  );

-- EVENTS: Public reads non-deleted events; Tier 1 reads all (including Trash)
DROP POLICY IF EXISTS "Public can read active events" ON public.events;
CREATE POLICY "Public can read active events"
  ON public.events FOR SELECT
  USING (
    is_deleted = false
    OR public.is_tier1_admin()
  );

-- Insert gated by can_admin_event(club_id, 'add')
DROP POLICY IF EXISTS "Authorized admins can insert events" ON public.events;
CREATE POLICY "Authorized admins can insert events"
  ON public.events FOR INSERT
  WITH CHECK (
    is_deleted = false
    AND public.can_admin_event(club_id, 'add')
  );

-- Update gated by edit or delete (soft-delete) or Tier 1 restore
DROP POLICY IF EXISTS "Authorized admins can update events" ON public.events;
CREATE POLICY "Authorized admins can update events"
  ON public.events FOR UPDATE
  USING (
    public.is_tier1_admin()
    OR (
      is_deleted = false
      AND (
        public.can_admin_event(club_id, 'edit')
        OR public.can_admin_event(club_id, 'delete')
      )
    )
  )
  WITH CHECK (
    -- Restoring a soft-deleted event (is_deleted -> false when previously true) or hard edits
    -- Note: Non-Tier 1 can only set is_deleted = true if they have 'delete' permission
    public.is_tier1_admin()
    OR (
      (is_deleted = false AND public.can_admin_event(club_id, 'edit'))
      OR
      (is_deleted = true AND public.can_admin_event(club_id, 'delete'))
    )
  );

-- Hard deletes restricted exclusively to Tier 1 (normally soft-delete is used)
DROP POLICY IF EXISTS "Only Tier 1 can hard delete events" ON public.events;
CREATE POLICY "Only Tier 1 can hard delete events"
  ON public.events FOR DELETE
  USING (public.is_tier1_admin());

-- AUDIT LOGS: 100% hidden and blocked for Tier 2, 3, 4 and public.
-- Only Tier 1 Super Admins can SELECT; direct client mutations are blocked.
DROP POLICY IF EXISTS "Only Tier 1 can read audit logs" ON public.audit_logs;
CREATE POLICY "Only Tier 1 can read audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_tier1_admin());

DROP POLICY IF EXISTS "Block direct client writes to audit logs" ON public.audit_logs;
CREATE POLICY "Block direct client writes to audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (false);
