import { createServerClient } from "@supabase/ssr";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { AdminProfile } from "@/types/database";

export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export async function createServerSupabase(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is ignored.
        }
      },
    },
  });
}

export function createServiceRoleClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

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
): Promise<AdminProfile | null> {
  const useServiceRole = isSupabaseAdminConfigured();
  const lookupClient = useServiceRole ? createServiceRoleClient() : ssrClient;

  const { data: byUserId, error: byUserIdErr } = await lookupClient
    .from("admin_profiles")
    .select("*, club:clubs(*)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (byUserIdErr) {
    console.error("[admin] admin_profiles lookup by user_id failed:", byUserIdErr.message);
  }

  if (byUserId) {
    const profile = byUserId as AdminProfile;
    return profile.is_active === false ? null : profile;
  }

  if (user.email) {
    const { data: byEmail, error: byEmailErr } = await lookupClient
      .from("admin_profiles")
      .select("*, club:clubs(*)")
      .ilike("email", user.email.trim())
      .maybeSingle();

    if (byEmailErr) {
      console.error("[admin] admin_profiles lookup by email failed:", byEmailErr.message);
    }

    if (byEmail) {
      const profile = byEmail as AdminProfile;
      if (profile.is_active === false) {
        return null;
      }
      if (!profile.user_id && useServiceRole) {
        await lookupClient
          .from("admin_profiles")
          .update({ user_id: user.id })
          .eq("id", profile.id);
        profile.user_id = user.id;
      }
      return profile;
    }
  }

  return null;
}
