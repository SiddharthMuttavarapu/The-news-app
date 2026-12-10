import { redirect } from "next/navigation";
import {
  createServerSupabase,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type {
  AdminProfile,
  AuditLog,
  CampusEvent,
  Club,
} from "@/types/database";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isSupabaseServerConfigured()) {
    redirect("/admin/login");
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const { data: myProfileData } = await supabase
    .from("admin_profiles")
    .select("*, club:clubs(*)")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!myProfileData) {
    redirect("/admin/login?error=unauthorized");
  }

  const profile = myProfileData as AdminProfile;

  // Fetch master clubs
  const { data: clubsData } = await supabase
    .from("clubs")
    .select("*")
    .order("name", { ascending: true });
  const clubs = (clubsData ?? []) as Club[];

  // Fetch events scoped to role (Tier 1/2 see all; Tier 3/4 see only their club)
  let eventsQuery = supabase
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

  // Fetch managed admins (RLS already enforces Tier 1 = all, Tier 3 = own club)
  let managedAdmins: AdminProfile[] = [];
  if (profile.tier === 1 || profile.tier === 3) {
    const { data: rosterData } = await supabase
      .from("admin_profiles")
      .select("*, club:clubs(*)")
      .order("tier", { ascending: true })
      .order("created_at", { ascending: false });
    managedAdmins = (rosterData ?? []) as AdminProfile[];
  }

  // STRICT TIER 1-ONLY SECRET AUDIT LOGBOOK
  // Never queried or serialized for Tier 2, Tier 3, or Tier 4.
  let auditLogs: AuditLog[] | undefined = undefined;
  if (profile.tier === 1) {
    const { data: logsData } = await supabase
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

