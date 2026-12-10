import { NextResponse } from "next/server";
import { requireAdminApiContext } from "@/lib/supabase/server";

const ALLOWED_FOLDERS = new Set(["poster", "during", "after"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB safety cap (client sends ~250KB WebP)

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiContext();
    if (!auth.ok) {
      return auth.response;
    }

    const { profile, adminClient } = auth;

    if (!profile.can_add && !profile.can_edit) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to upload event media." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const clubIdRaw = String(formData.get("clubId") ?? "").trim();
    const eventSlugRaw = String(formData.get("eventSlug") ?? "draft-event").trim();
    const folderRaw = String(formData.get("folder") ?? "poster").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Uploaded image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    if (!ALLOWED_FOLDERS.has(folderRaw)) {
      return NextResponse.json({ error: "Invalid media folder." }, { status: 400 });
    }

    const isScopedClubRole = profile.tier === 3 || profile.tier === 4;
    if (isScopedClubRole) {
      if (!profile.club_id || clubIdRaw !== profile.club_id) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Club-scoped admins can only upload media for their assigned club.",
          },
          { status: 403 }
        );
      }
    }

    const safeClub = (isScopedClubRole ? profile.club_id! : clubIdRaw || "general").replace(
      /[^a-z0-9-]/gi,
      "-"
    );
    const safeSlug = (eventSlugRaw || "draft-event").replace(/[^a-z0-9-]/gi, "-");
    const fileName = `${folderRaw}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}.webp`;
    const storagePath = `${safeClub}/${safeSlug}/${fileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await adminClient.storage
      .from("campus-media")
      .upload(storagePath, buffer, {
        cacheControl: "31536000",
        contentType: file.type || "image/webp",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message },
        { status: 400 }
      );
    }

    const { data: publicData } = adminClient.storage
      .from("campus-media")
      .getPublicUrl(storagePath);

    return NextResponse.json({ url: publicData.publicUrl }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
