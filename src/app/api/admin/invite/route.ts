import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleClient,
  isSupabaseAdminConfigured,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AdminProfile, AdminTier } from "@/types/database";

interface InviteRequestBody {
  email: string;
  fullName: string;
  tier: AdminTier;
  clubId?: string | null;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export async function POST(request: Request) {
  if (!isSupabaseServerConfigured() || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server Supabase credentials (including SUPABASE_SERVICE_ROLE_KEY) are not configured.",
      },
      { status: 500 }
    );
  }

  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch caller's admin profile
    const { data: callerProfile, error: profileError } = await supabase
      .from("admin_profiles")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (profileError || !callerProfile) {
      return NextResponse.json(
        { error: "Forbidden: No active admin profile found." },
        { status: 403 }
      );
    }

    const caller = callerProfile as AdminProfile;
    const body = (await request.json()) as InviteRequestBody;

    const email = body.email?.trim().toLowerCase();
    const fullName = body.fullName?.trim();
    const targetTier = body.tier;

    if (!email || !fullName || ![1, 2, 3, 4].includes(targetTier)) {
      return NextResponse.json(
        { error: "Valid email, full name, and target tier are required." },
        { status: 400 }
      );
    }

    // Enforce strict 4-Tier Invite Hierarchy
    let resolvedClubId: string | null = null;
    let canAdd = Boolean(body.canAdd);
    let canEdit = Boolean(body.canEdit);
    let canDelete = Boolean(body.canDelete);

    if (caller.tier === 1) {
      if (targetTier === 1) {
        resolvedClubId = null;
        canAdd = true;
        canEdit = true;
        canDelete = true;
      } else if (targetTier === 2) {
        resolvedClubId = null;
      } else if (targetTier === 3 || targetTier === 4) {
        if (!body.clubId) {
          return NextResponse.json(
            { error: "Club assignment is required for Tier 3 and Tier 4 admins." },
            { status: 400 }
          );
        }
        resolvedClubId = body.clubId;
        if (targetTier === 3) {
          canAdd = true;
          canEdit = true;
          canDelete = true;
        }
      }
    } else if (caller.tier === 3) {
      if (targetTier !== 4) {
        return NextResponse.json(
          { error: "Tier 3 Club Leads can only invite Tier 4 Club Sub-Admins." },
          { status: 403 }
        );
      }
      if (!caller.club_id) {
        return NextResponse.json(
          { error: "Your Club Lead profile is missing a club assignment." },
          { status: 403 }
        );
      }
      // Strictly lock Tier 4 to the Club Lead's own club
      resolvedClubId = caller.club_id;
    } else {
      return NextResponse.json(
        { error: "Tier 2 and Tier 4 admins cannot invite users." },
        { status: 403 }
      );
    }

    const adminClient = createServiceRoleClient();
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const redirectTo = `${siteUrl}/auth/callback?next=/admin`;

    // Check if email already has an admin_profile
    const { data: existingProfile } = await adminClient
      .from("admin_profiles")
      .select("id")
      .ilike("email", email)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        { error: "An admin profile already exists for this email address." },
        { status: 409 }
      );
    }

    // 1. Invite via Supabase Auth Admin API
    let authUserId: string | null = null;
    let magicActionLink: string | null = null;

    const { data: inviteData, error: inviteErr } =
      await adminClient.auth.admin.inviteUserByEmail(email, {
        redirectTo,
        data: {
          full_name: fullName,
          tier: targetTier,
        },
      });

    if (inviteErr) {
      // Fallback: user may already exist in auth.users; generate a magic link
      const { data: linkData, error: linkErr } =
        await adminClient.auth.admin.generateLink({
          type: "magiclink",
          email,
          options: { redirectTo },
        });

      if (linkErr) {
        return NextResponse.json(
          { error: `Auth invite failed: ${inviteErr.message}` },
          { status: 500 }
        );
      }

      authUserId = linkData.user?.id ?? null;
      magicActionLink = linkData.properties?.action_link ?? null;
    } else {
      authUserId = inviteData.user?.id ?? null;
    }

    // 2. Insert admin_profiles record (triggers automatic INVITE_USER audit log!)
    const { data: insertedProfile, error: insertErr } = await adminClient
      .from("admin_profiles")
      .insert({
        user_id: authUserId,
        email,
        full_name: fullName,
        tier: targetTier,
        club_id: resolvedClubId,
        can_add: canAdd,
        can_edit: canEdit,
        can_delete: canDelete,
        invited_by: caller.id,
        is_active: true,
      })
      .select("*, club:clubs(*)")
      .single();

    if (insertErr) {
      return NextResponse.json(
        { error: `Failed to save admin profile: ${insertErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      profile: insertedProfile,
      magicLink: magicActionLink,
      message: magicActionLink
        ? "Admin profile created and magic link generated."
        : "Invitation email dispatched via Supabase Auth and RBAC profile created.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

