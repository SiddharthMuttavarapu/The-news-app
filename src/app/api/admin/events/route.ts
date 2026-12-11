import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import { slugify } from "@/lib/event-status";
import {
  EVENT_CATEGORIES,
  type EventCategory,
  type WinnerEntry,
} from "@/types/database";

interface CreateEventBody {
  title: string;
  slug: string;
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

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile, adminClient } = auth;

    if (!profile.can_add) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to create events." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as CreateEventBody;
    const isScopedClubRole = profile.tier === 3 || profile.tier === 4;

    if (isScopedClubRole) {
      if (!profile.club_id || body.club_id !== profile.club_id) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Club-scoped admins can only create events under their assigned club.",
          },
          { status: 403 }
        );
      }
    }

    const resolvedClubId = isScopedClubRole ? profile.club_id! : body.club_id;
    const title = body.title?.trim();
    const slug = slugify(body.slug ?? title ?? "");
    const venue = body.venue?.trim();
    const description = body.description?.trim();

    if (
      !title ||
      !slug ||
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

    const { data: createdEvent, error: insertErr } = await adminClient
      .from("events")
      .insert({
        title,
        slug,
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
        recap_published_at: hasRecap ? new Date().toISOString() : null,
        is_deleted: false,
        created_by: profile.id,
        updated_by: profile.id,
      })
      .select("*, club:clubs(*)")
      .single();

    if (insertErr || !createdEvent) {
      return NextResponse.json(
        { error: insertErr?.message ?? "Failed to create event." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: "CREATE_EVENT",
      actionSummary: `Created event "${createdEvent.title}"`,
      clubId: createdEvent.club_id,
      eventId: createdEvent.id,
      target: createdEvent.slug,
      metadata: {
        slug: createdEvent.slug,
        has_recap: createdEvent.has_recap,
      },
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/events/${createdEvent.slug}`);

    return NextResponse.json({ event: createdEvent }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create event.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
