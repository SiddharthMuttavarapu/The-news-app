import { createServerClient } from "@supabase/ssr";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { AdminProfile, AuditActionType, Club } from "@/types/database";

function getNormalizedPublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return { url, anonKey };
}

function getNormalizedAdminConfig() {
  const { url } = getNormalizedPublicConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return { url, serviceKey };
}

export function isSupabaseServerConfigured(): boolean {
  const { url, anonKey } = getNormalizedPublicConfig();
  return Boolean(url && anonKey);
}

export function isSupabaseAdminConfigured(): boolean {
  const { url, serviceKey } = getNormalizedAdminConfig();
  return Boolean(url && serviceKey);
}

export async function createServerSupabase(): Promise<SupabaseClient> {
  const { url, anonKey } = getNormalizedPublicConfig();

  if (!url || !anonKey) {
    throw new Error("Supabase server environment variables are not configured.");
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
            })
          );
        } catch {
          // Called from a Server Component where setting cookies is ignored.
        }
      },
    },
  });
}

export function createServiceRoleClient(): SupabaseClient {
  const { url, serviceKey } = getNormalizedAdminConfig();

  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL are required on the server."
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export interface AdminProfileResolution {
  profile: AdminProfile | null;
  reason: string | null;
}

async function attachClubIfNeeded(
  client: SupabaseClient,
  profile: AdminProfile
): Promise<AdminProfile> {
  if (!profile.club_id) {
    return { ...profile, club: null };
  }
  const { data: clubData } = await client
    .from("clubs")
    .select("*")
    .eq("id", profile.club_id)
    .maybeSingle();

  return {
    ...profile,
    club: (clubData as Club | null) ?? null,
  };
}

/**
 * Resolves the active AdminProfile for an authenticated Supabase Auth user.
 * Prefers the server-only service role client (when configured) after
 * `auth.getUser()` has verified the JWT so RLS quirks on `admin_profiles`
 * never lock out legitimate admins. Matches by `user_id` first, then by
 * `email` (regardless of email domain) and links `user_id` if missing.
 */
export async function resolveAdminProfileForUser(
  ssrClient: SupabaseClient,
  user: User
): Promise<AdminProfileResolution> {
  const useServiceRole = isSupabaseAdminConfigured();
  const lookupClient = useServiceRole ? createServiceRoleClient() : ssrClient;

  const { data: byUserId, error: byUserIdErr } = await lookupClient
    .from("admin_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (byUserIdErr) {
    console.error(
      "[admin] admin_profiles lookup by user_id failed:",
      byUserIdErr.message
    );
    return {
      profile: null,
      reason: useServiceRole
        ? `profile_query_err:${byUserIdErr.message}`
        : `service_key_missing:${byUserIdErr.message}`,
    };
  }

  if (byUserId) {
    const raw = byUserId as AdminProfile;
    if (raw.is_active === false) {
      return { profile: null, reason: "profile_inactive" };
    }
    const profile = await attachClubIfNeeded(lookupClient, raw);
    return { profile, reason: null };
  }

  if (user.email) {
    const { data: byEmail, error: byEmailErr } = await lookupClient
      .from("admin_profiles")
      .select("*")
      .ilike("email", user.email.trim())
      .maybeSingle();

    if (byEmailErr) {
      console.error(
        "[admin] admin_profiles lookup by email failed:",
        byEmailErr.message
      );
      return {
        profile: null,
        reason: useServiceRole
          ? `profile_query_err:${byEmailErr.message}`
          : `service_key_missing:${byEmailErr.message}`,
      };
    }

    if (byEmail) {
      const raw = byEmail as AdminProfile;
      if (raw.is_active === false) {
        return { profile: null, reason: "profile_inactive" };
      }
      if (!raw.user_id && useServiceRole) {
        await lookupClient
          .from("admin_profiles")
          .update({ user_id: user.id })
          .eq("id", raw.id);
        raw.user_id = user.id;
      }
      const profile = await attachClubIfNeeded(lookupClient, raw);
      return { profile, reason: null };
    }
  }

  return {
    profile: null,
    reason: useServiceRole ? "profile_not_found" : "service_key_missing",
  };
}

export type RequireAdminResult =
  | { ok: true; profile: AdminProfile; adminClient: SupabaseClient }
  | { ok: false; response: NextResponse };

/**
 * Shared server-side guard for all `/api/admin/*` route handlers.
 * Verifies the httpOnly session cookie via `auth.getUser()`, resolves the
 * active `admin_profiles` row, and returns a service-role client for mutations.
 */
export async function requireAdminApiContext(): Promise<RequireAdminResult> {
  if (!isSupabaseServerConfigured() || !isSupabaseAdminConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Server Supabase credentials (including SUPABASE_SERVICE_ROLE_KEY) are not configured.",
        },
        { status: 500 }
      ),
    };
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { profile, reason } = await resolveAdminProfileForUser(supabase, user);

  if (!profile) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Forbidden: No active admin profile found (${
            reason ?? "unauthorized"
          }).`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    profile,
    adminClient: createServiceRoleClient(),
  };
}

export interface WriteAuditLogInput {
  adminClient: SupabaseClient;
  actor: AdminProfile;
  actionType: AuditActionType;
  actionSummary: string;
  clubId?: string | null;
  eventId?: string | null;
  target?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Inserts an immutable audit log row via `createServiceRoleClient()`,
 * recording the acting admin, their sponsor (`invited_by`), action, target, and summary.
 */
export async function writeAuditLog({
  adminClient,
  actor,
  actionType,
  actionSummary,
  clubId = null,
  eventId = null,
  target,
  metadata = {},
}: WriteAuditLogInput): Promise<void> {
  let sponsor: Pick<AdminProfile, "id" | "full_name" | "email"> | null = null;

  if (actor.invited_by) {
    const { data: sponsorData } = await adminClient
      .from("admin_profiles")
      .select("id, full_name, email")
      .eq("id", actor.invited_by)
      .maybeSingle();
    if (sponsorData) {
      sponsor = sponsorData as Pick<AdminProfile, "id" | "full_name" | "email">;
    }
  }

  const { error } = await adminClient.from("audit_logs").insert({
    actor_id: actor.id,
    actor_name: actor.full_name,
    actor_email: actor.email,
    invited_by_id: sponsor?.id ?? actor.invited_by ?? null,
    invited_by_name: sponsor?.full_name ?? null,
    invited_by_email: sponsor?.email ?? null,
    club_id: clubId,
    event_id: eventId,
    action_type: actionType,
    action_summary: actionSummary,
    metadata: {
      actor_tier: actor.tier,
      ...(target ? { target } : {}),
      ...metadata,
    },
  });

  if (error) {
    console.error("[audit_logs] Failed to insert audit record:", error.message);
  }
}
