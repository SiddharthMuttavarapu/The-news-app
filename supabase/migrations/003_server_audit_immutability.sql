-- ============================================================================
-- Migration 003: Server-Side Audit Logging & Strict Immutability Policies
-- ============================================================================
-- All admin mutations now execute via authenticated Next.js API routes using
-- the service-role client, which explicitly inserts immutable rows into
-- public.audit_logs. Dropping the redundant row triggers prevents duplicate
-- entries while keeping audit_logs strictly append-only and Tier 1-only.

DROP TRIGGER IF EXISTS trg_events_audit ON public.events;
DROP TRIGGER IF EXISTS trg_admin_invite_audit ON public.admin_profiles;

DROP POLICY IF EXISTS "Block direct client updates to audit logs" ON public.audit_logs;
CREATE POLICY "Block direct client updates to audit logs"
  ON public.audit_logs FOR UPDATE
  USING (false);

DROP POLICY IF EXISTS "Block direct client deletes to audit logs" ON public.audit_logs;
CREATE POLICY "Block direct client deletes to audit logs"
  ON public.audit_logs FOR DELETE
  USING (false);
