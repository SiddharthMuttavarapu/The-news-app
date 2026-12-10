import { randomInt } from "crypto";
import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import type { AdminProfile, AdminTier } from "@/types/database";

interface InviteRequestBody {
  email: string;
  fullName: string;
  tier: AdminTier;
  clubId?: string | null;
  club_id?: string | null;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  initialPassword?: string;
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

function generateTemporaryPassword(length = 12): string {
  const chars = [
    UPPER[randomInt(UPPER.length)],
    LOWER[randomInt(LOWER.length)],
    DIGITS[randomInt(DIGITS.length)],
    SYMBOLS[randomInt(SYMBOLS.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

async function findAuthUserIdByEmail(
  adminClient: ReturnType<
    typeof import("@/lib/supabase/server").createServiceRoleClient
  >,
  email: string
): Promise<string | null> {
  const target = email.toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error || !data?.users?.length) {
      return null;
    }

    const match = data.users.find(
      (u) => u.email?.toLowerCase() === target
    );
    if (match) {
      return match.id;
    }

    if (data.users.length < perPage) {
      return null;
    }
    page += 1;
  }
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
    const suppliedPassword = body.initialPassword?.trim() ?? "";

    if (!email || !fullName || ![1, 2, 3, 4].includes(targetTier)) {
      return NextResponse.json(
        { error: "Valid email, full name, and target tier are required." },
        { status: 400 }
      );
    }

    if (suppliedPassword && suppliedPassword.length < 8) {
      return NextResponse.json(
        {
          error:
            "Initial password must be at least 8 characters (or leave blank to auto-generate).",
        },
        { status: 400 }
      );
    }

    const temporaryPassword =
      suppliedPassword || generateTemporaryPassword(12);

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
      resolvedClubId = caller.club_id;
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Prevent Tier 3 from modifying an existing higher-tier or cross-club admin
    const { data: existingProfileData } = await adminClient
      .from("admin_profiles")
      .select("*")
      .ilike("email", email)
      .maybeSingle();

    const existingProfile = existingProfileData as AdminProfile | null;

    if (existingProfile && caller.tier === 3) {
      if (
        existingProfile.tier !== 4 ||
        existingProfile.club_id !== caller.club_id
      ) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Cannot modify credentials for an admin outside your club Tier 4 scope.",
          },
          { status: 403 }
        );
      }
    }

    // 1. Provision or update user directly in Supabase Auth (zero rate-limited emails)
    let authUserId: string | null = null;

    const { data: createdAuth, error: createAuthErr } =
      await adminClient.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          tier: targetTier,
        },
      });

    if (createAuthErr) {
      const existingAuthId =
        existingProfile?.user_id ??
        (await findAuthUserIdByEmail(adminClient, email));

      if (!existingAuthId) {
        return NextResponse.json(
          { error: `Auth account creation failed: ${createAuthErr.message}` },
          { status: 400 }
        );
      }

      const { data: updatedAuth, error: updateAuthErr } =
        await adminClient.auth.admin.updateUserById(existingAuthId, {
          password: temporaryPassword,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            tier: targetTier,
          },
        });

      if (updateAuthErr) {
        return NextResponse.json(
          { error: `Auth account update failed: ${updateAuthErr.message}` },
          { status: 400 }
        );
      }

      authUserId = updatedAuth.user?.id ?? existingAuthId;
    } else {
      authUserId = createdAuth.user?.id ?? null;
    }

    // 2. Upsert admin_profiles record
    const profilePayload = {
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
    };

    const { data: upsertedProfile, error: upsertErr } = existingProfile
      ? await adminClient
          .from("admin_profiles")
          .update(profilePayload)
          .eq("id", existingProfile.id)
          .select("*, club:clubs(*)")
          .single()
      : await adminClient
          .from("admin_profiles")
          .insert(profilePayload)
          .select("*, club:clubs(*)")
          .single();

    if (upsertErr || !upsertedProfile) {
      return NextResponse.json(
        {
          error: `Failed to save admin profile: ${
            upsertErr?.message ?? "Unknown error"
          }`,
        },
        { status: 500 }
      );
    }

    // 3. Immutable audit log entry via service role client (never logs password)
    await writeAuditLog({
      adminClient,
      actor: caller,
      actionType: "INVITE_USER",
      actionSummary: `${
        existingProfile ? "Re-issued credentials for" : "Invited"
      } ${email} as Tier ${targetTier} admin`,
      clubId: resolvedClubId,
      target: email,
      metadata: {
        invited_profile_id: upsertedProfile.id,
        invited_email: email,
        invited_tier: targetTier,
        can_add: canAdd,
        can_edit: canEdit,
        can_delete: canDelete,
        reissued: Boolean(existingProfile),
      },
    });

    return NextResponse.json({
      ok: true,
      profile: upsertedProfile,
      temporaryPassword,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
