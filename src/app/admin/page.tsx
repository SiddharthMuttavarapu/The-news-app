import { redirect } from "next/navigation";
import {
  createServerSupabase,
  createServiceRoleClient,
  isSupabaseAdminConfigured,
  isSupabaseServerConfigured,
  resolveAdminProfileForUser,
} from "@/lib/supabase/server";
import type {
  AdminProfile,
  AuditLog,
  CampusEvent,
  Club,
} from "@/types/database";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

function redirectUnauthorized(reason: string): never {
  redirect(`/admin/login?error=unauthorized&reason=${encodeURIComponent(reason)}`);
}

export default async function AdminPage() {
  if (!isSupabaseServerConfigured()) {
    redirectUnauthorized("supabase_env_missing");
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
    error: getUserError,
  } = await supabase.auth.getUser();

  if (getUserError) {
    redirectUnauthorized(`getUser_err:${getUserError.message}`);
  }

  if (!user) {
    redirectUnauthorized("no_session_user");
  }

  const { profile, reason } = await resolveAdminProfileForUser(supabase, user);

  if (!profile) {
    redirectUnauthorized(reason ?? "profile_not_found");
  }

  // Use service role client for server-enforced, role-scoped reads when available
  // so SSR never fails silently on RLS; RBAC scoping below remains strictly enforced.
  const db = isSupabaseAdminConfigured()
    ? createServiceRoleClient()
    : supabase;

  // Fetch master clubs
  const { data: clubsData } = await db
    .from("clubs")
    .select("*")
    .order("name", { ascending: true });
  const clubs = (clubsData ?? []) as Club[];

  // Fetch events scoped to role (Tier 1/2 see all; Tier 3/4 see only their club)
  let eventsQuery = db
    .from("events")
    .select("*, club:clubs(*)")
    .order("event_date", { ascending: false });

  if (profile.tier !== 1) {
    eventsQuery = eventsQuery.eq("is_deleted", false);
  }
  if ((profile.tier === 3 || profile.tier === 4) && profile.club_id) {
    eventsQuery = eventsQuery.eq("club_id", profile.club_id);
  }

  const { data: eventsData } = await eventsQuery;
  const events = (eventsData ?? []) as CampusEvent[];

  // Fetch managed admins (Tier 1 = all; Tier 3 = own club)
  let managedAdmins: AdminProfile[] = [];
  if (profile.tier === 1) {
    const { data: rosterData } = await db
      .from("admin_profiles")
      .select("*, club:clubs(*)")
      .order("tier", { ascending: true })
      .order("created_at", { ascending: false });
    managedAdmins = (rosterData ?? []) as AdminProfile[];
  } else if (profile.tier === 3 && profile.club_id) {
    const { data: rosterData } = await db
      .from("admin_profiles")
      .select("*, club:clubs(*)")
      .eq("club_id", profile.club_id)
      .order("tier", { ascending: true })
      .order("created_at", { ascending: false });
    managedAdmins = (rosterData ?? []) as AdminProfile[];
  }

  // STRICT TIER 1-ONLY SECRET AUDIT LOGBOOK
  // Never queried or serialized for Tier 2, Tier 3, or Tier 4.
  let auditLogs: AuditLog[] | undefined = undefined;
  if (profile.tier === 1) {
    const { data: logsData } = await db
      .from("audit_logs")
      .select("*, club:clubs(*)")
      .order("created_at", { ascending: false })
      .limit(200);
    auditLogs = (logsData ?? []) as AuditLog[];
  }

  return (
    <AdminDashboardClient
      profile={profile}
      initialEvents={events}
      initialClubs={clubs}
      initialManagedAdmins={managedAdmins}
      initialAuditLogs={auditLogs}
    />
  );
}
