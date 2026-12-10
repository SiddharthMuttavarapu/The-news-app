import { NextResponse } from "next/server";
import {
  createServerSupabase,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/admin";

  if (!isSupabaseServerConfigured()) {
    return NextResponse.redirect(new URL("/admin/login", requestUrl.origin));
  }

  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, requestUrl.origin));
    }
  }

  return NextResponse.redirect(
    new URL("/admin/login?error=auth_callback_failed", requestUrl.origin)
  );
}

