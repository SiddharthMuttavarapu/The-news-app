-- ============================================================================
-- Migration 004: Allow CHANGE_PASSWORD in audit_logs action_type check
-- ============================================================================

ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_action_type_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_action_type_check CHECK (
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
  );
