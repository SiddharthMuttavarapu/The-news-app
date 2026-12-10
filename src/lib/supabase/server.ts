import { createServerClient } from "@supabase/ssr";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { AdminProfile, Club } from "@/types/database";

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
              httpOnly: false,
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
