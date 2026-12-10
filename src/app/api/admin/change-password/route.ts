import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleClient,
  isSupabaseAdminConfigured,
  isSupabaseServerConfigured,
  resolveAdminProfileForUser,
  writeAuditLog,
} from "@/lib/supabase/server";

interface ChangePasswordBody {
  newPassword?: string;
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

    const { profile, reason } = await resolveAdminProfileForUser(
      supabase,
      user
    );

    if (!profile) {
      return NextResponse.json(
        {
          error: `Forbidden: No active admin profile found (${
            reason ?? "unauthorized"
          }).`,
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as ChangePasswordBody;
    const newPassword = body.newPassword;

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const adminClient = createServiceRoleClient();
    const { error: updateErr } = await adminClient.auth.admin.updateUserById(
      user.id,
      { password: newPassword }
    );

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message },
        { status: 400 }
      );
    }

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: "CHANGE_PASSWORD",
      actionSummary: `Updated account password for ${profile.email}`,
      clubId: profile.club_id,
      target: profile.email,
      metadata: {
        self_service: true,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update password.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
