import { NextResponse } from "next/server";
import {
  requireAdminApiContext,
  writeAuditLog,
} from "@/lib/supabase/server";
import { slugify } from "@/lib/event-status";

interface CreateClubBody {
  name: string;
  short_code: string;
  description?: string | null;
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile, adminClient } = auth;

    if (profile.tier !== 1) {
      return NextResponse.json(
        { error: "Forbidden: Only Tier 1 Super Admins can manage master clubs." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as CreateClubBody;
    const name = body.name?.trim();
    const shortCode = body.short_code?.trim().toUpperCase();
    const slug = slugify(name ?? "");

    if (!name || !shortCode || !slug) {
      return NextResponse.json(
        { error: "Club name and short code are required." },
        { status: 400 }
      );
    }

    const { data: createdClub, error: insertErr } = await adminClient
      .from("clubs")
      .insert({
        name,
        slug,
        short_code: shortCode,
        description: body.description?.trim() || null,
      })
      .select("*")
      .single();

    if (insertErr || !createdClub) {
      return NextResponse.json(
        { error: insertErr?.message ?? "Failed to create club." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      adminClient,
      actor: profile,
      actionType: "MANAGE_CLUB",
      actionSummary: `Created master club "${createdClub.name}" (${createdClub.short_code})`,
      clubId: createdClub.id,
      target: createdClub.slug,
      metadata: {
        short_code: createdClub.short_code,
      },
    });

    return NextResponse.json({ club: createdClub }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create club.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
