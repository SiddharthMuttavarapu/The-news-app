import { NextResponse } from "next/server";
import {
  createServerSupabase,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function POST() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ ok: true });
  }

  try {
    const supabase = await createServerSupabase();
    await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign-out failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
