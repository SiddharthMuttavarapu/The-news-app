import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import type { CampusEvent } from "@/types/database";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile, adminClient } = auth;
    const { id } = await context.params;

    if (profile.tier !== 1) {
      return NextResponse.json(
        { error: "Forbidden: Only Tier 1 Super Admins can restore trashed events." },
        { status: 403 }
      );
    }

    const { data: existingData, error: fetchErr } = await adminClient
      .from("events")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existingData) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const existingEvent = existingData as CampusEvent;

    const { data: restoredEvent, error: restoreErr } = await adminClient
      .from("events")
      .update({
        is_deleted: false,
        deleted_at: null,
        deleted_by: null,
        updated_by: profile.id,
      })
      .eq("id", id)
      .select("*, club:clubs(*)")
      .single();

    if (restoreErr || !restoredEvent) {
      return NextResponse.json(
        { error: restoreErr?.message ?? "Failed to restore event." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: "RESTORE_EVENT",
      actionSummary: `Restored event "${existingEvent.title}" from Trash`,
      clubId: existingEvent.club_id,
      eventId: existingEvent.id,
      target: existingEvent.slug,
      metadata: {
        slug: existingEvent.slug,
        is_deleted: false,
      },
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/events/${existingEvent.slug}`);

    return NextResponse.json({ event: restoredEvent });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to restore event.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
