import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import type { AdminTier } from "@/types/database";

interface InviteRequestBody {
  email: string;
  fullName: string;
  tier: AdminTier;
  clubId?: string | null;
  club_id?: string | null;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile: caller, adminClient } = auth;

    // Tier 2 and Tier 4 must receive 403 Forbidden
    if (caller.tier === 2 || caller.tier === 4) {
      return NextResponse.json(
        { error: "Forbidden: Tier 2 and Tier 4 admins cannot invite users." },
        { status: 403 }
      );
    }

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

    let resolvedClubId: string | null = null;
    let canAdd = Boolean(body.canAdd);
    let canEdit = Boolean(body.canEdit);
    let canDelete = Boolean(body.canDelete);

    if (caller.tier === 1) {
      // Tier 1 can invite Tier 1, 2, or 3
      if (![1, 2, 3].includes(targetTier)) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Tier 1 Super Admins can only invite Tier 1, Tier 2, or Tier 3 admins.",
          },
          { status: 403 }
        );
      }

      if (targetTier === 1) {
        resolvedClubId = null;
        canAdd = true;
        canEdit = true;
        canDelete = true;
      } else if (targetTier === 2) {
        resolvedClubId = null;
      } else if (targetTier === 3) {
        const requestedClubId = body.clubId ?? body.club_id ?? null;
        if (!requestedClubId) {
          return NextResponse.json(
            { error: "Club assignment is required for Tier 3 Club Leads." },
            { status: 400 }
          );
        }
        resolvedClubId = requestedClubId;
        canAdd = true;
        canEdit = true;
        canDelete = true;
      }
    } else if (caller.tier === 3) {
      // Tier 3 can ONLY invite Tier 4, and server MUST force club_id = caller.club_id
      if (targetTier !== 4) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Tier 3 Club Leads can only invite Tier 4 Club Sub-Admins.",
          },
          { status: 403 }
        );
      }
      if (!caller.club_id) {
        return NextResponse.json(
          { error: "Your Club Lead profile is missing a club assignment." },
          { status: 403 }
        );
      }
      // Strictly ignore any club_id / clubId supplied in request body
      resolvedClubId = caller.club_id;
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
      new URL(request.url).origin;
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

    // 2. Insert admin_profiles record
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

    if (insertErr || !insertedProfile) {
      return NextResponse.json(
        {
          error: `Failed to save admin profile: ${
            insertErr?.message ?? "Unknown error"
          }`,
        },
        { status: 500 }
      );
    }

    // 3. Immutable audit log entry via service role client
    await writeAuditLog({
      adminClient,
      actor: caller,
      actionType: "INVITE_USER",
      actionSummary: `Invited ${email} as Tier ${targetTier} admin`,
      clubId: resolvedClubId,
      target: email,
      metadata: {
        invited_profile_id: insertedProfile.id,
        invited_email: email,
        invited_tier: targetTier,
        can_add: canAdd,
        can_edit: canEdit,
        can_delete: canDelete,
      },
    });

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
