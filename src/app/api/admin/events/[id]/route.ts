import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import {
  EVENT_CATEGORIES,
  type CampusEvent,
  type EventCategory,
  type WinnerEntry,
} from "@/types/database";

interface UpdateEventBody {
  title: string;
  club_id: string;
  category: EventCategory;
  event_date: string;
  registration_deadline: string;
  venue: string;
  poster_url?: string | null;
  description: string;
  registration_url?: string | null;
  has_recap?: boolean;
  recap_headline?: string | null;
  recap_writeup?: string | null;
  winners_list?: WinnerEntry[];
  during_photos?: string[];
  after_photos?: string[];
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile, adminClient } = auth;
    const { id } = await context.params;

    if (!profile.can_edit) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to edit events." },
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
    if (existingEvent.is_deleted) {
      return NextResponse.json(
        { error: "Cannot edit a soft-deleted event before restoring it." },
        { status: 400 }
      );
    }

    const isScopedClubRole = profile.tier === 3 || profile.tier === 4;
    if (isScopedClubRole) {
      if (!profile.club_id || existingEvent.club_id !== profile.club_id) {
        return NextResponse.json(
          {
            error:
              "Forbidden: You can only edit events belonging to your assigned club.",
          },
          { status: 403 }
        );
      }
    }

    const body = (await request.json()) as UpdateEventBody;
    if (isScopedClubRole && body.club_id && body.club_id !== profile.club_id) {
      return NextResponse.json(
        {
          error:
            "Forbidden: You cannot reassign an event to a different club.",
        },
        { status: 403 }
      );
    }

    const resolvedClubId = isScopedClubRole
      ? profile.club_id!
      : body.club_id || existingEvent.club_id;

    const title = body.title?.trim();
    const venue = body.venue?.trim();
    const description = body.description?.trim();

    if (
      !title ||
      !resolvedClubId ||
      !EVENT_CATEGORIES.includes(body.category) ||
      !body.event_date ||
      !body.registration_deadline ||
      !venue ||
      !description
    ) {
      return NextResponse.json(
        { error: "Missing or invalid required event fields." },
        { status: 400 }
      );
    }

    const hasRecap = Boolean(body.has_recap);
    if (hasRecap && (!body.recap_headline?.trim() || !body.recap_writeup?.trim())) {
      return NextResponse.json(
        { error: "Part 2 Recap requires both headline and writeup." },
        { status: 400 }
      );
    }

    const { data: updatedEvent, error: updateErr } = await adminClient
      .from("events")
      .update({
        title,
        club_id: resolvedClubId,
        category: body.category,
        event_date: new Date(body.event_date).toISOString(),
        registration_deadline: new Date(body.registration_deadline).toISOString(),
        venue,
        poster_url: body.poster_url?.trim() || null,
        description,
        registration_url: body.registration_url?.trim() || null,
        has_recap: hasRecap,
        recap_headline: hasRecap ? body.recap_headline!.trim() : null,
        recap_writeup: hasRecap ? body.recap_writeup!.trim() : null,
        winners_list: hasRecap ? body.winners_list ?? [] : [],
        during_photos: hasRecap ? body.during_photos ?? [] : [],
        after_photos: hasRecap ? body.after_photos ?? [] : [],
        recap_published_at: hasRecap
          ? existingEvent.recap_published_at ?? new Date().toISOString()
          : null,
        updated_by: profile.id,
      })
      .eq("id", id)
      .select("*, club:clubs(*)")
      .single();

    if (updateErr || !updatedEvent) {
      return NextResponse.json(
        { error: updateErr?.message ?? "Failed to update event." },
        { status: 400 }
      );
    }

    const isAddingRecap = !existingEvent.has_recap && Boolean(updatedEvent.has_recap);

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: isAddingRecap ? "ADD_RECAP" : "EDIT_EVENT",
      actionSummary: isAddingRecap
        ? `Published Part 2 Recap for "${updatedEvent.title}"`
        : `Updated event "${updatedEvent.title}"`,
      clubId: updatedEvent.club_id,
      eventId: updatedEvent.id,
      target: updatedEvent.slug,
      metadata: {
        slug: updatedEvent.slug,
        has_recap: updatedEvent.has_recap,
      },
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/events/${updatedEvent.slug}`);

    return NextResponse.json({ event: updatedEvent });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update event.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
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

    if (!profile.can_delete) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to delete events." },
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

    if (profile.tier === 3 || profile.tier === 4) {
      if (!profile.club_id || existingEvent.club_id !== profile.club_id) {
        return NextResponse.json(
          {
            error:
              "Forbidden: You can only soft-delete events belonging to your assigned club.",
          },
          { status: 403 }
        );
      }
    }

    if (existingEvent.is_deleted) {
      return NextResponse.json({ ok: true });
    }

    const deletedAt = new Date().toISOString();
    const { error: deleteErr } = await adminClient
      .from("events")
      .update({
        is_deleted: true,
        deleted_at: deletedAt,
        deleted_by: profile.id,
        updated_by: profile.id,
      })
      .eq("id", id);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 400 });
    }

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: "SOFT_DELETE_EVENT",
      actionSummary: `Soft-deleted event "${existingEvent.title}"`,
      clubId: existingEvent.club_id,
      eventId: existingEvent.id,
      target: existingEvent.slug,
      metadata: {
        slug: existingEvent.slug,
        is_deleted: true,
      },
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/events/${existingEvent.slug}`);

    return NextResponse.json({ ok: true, deleted_at: deletedAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete event.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
