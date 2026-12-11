import { cache } from "react";
import type { CampusEvent, Club } from "@/types/database";
import { DEMO_CLUBS, getDemoEvents } from "@/lib/demo-data";
import {
  createServerSupabase,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export const getPublicClubs = cache(async (): Promise<Club[]> => {
  if (!isSupabaseServerConfigured()) {
    return DEMO_CLUBS;
  }

  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from("clubs")
      .select("*")
      .order("name", { ascending: true });

    if (error || !data) {
      return [];
    }

    return data as Club[];
  } catch {
    return [];
  }
});

export const getPublicEvents = cache(async (): Promise<CampusEvent[]> => {
  if (!isSupabaseServerConfigured()) {
    return getDemoEvents();
  }

  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from("events")
      .select("*, club:clubs(*)")
      .eq("is_deleted", false)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return data as CampusEvent[];
  } catch {
    return [];
  }
});

export const getPublicEventBySlug = cache(
  async (slug: string): Promise<CampusEvent | null> => {
    if (!isSupabaseServerConfigured()) {
      return getDemoEvents().find((e) => e.slug === slug && !e.is_deleted) ?? null;
    }

    try {
      const supabase = await createServerSupabase();
      const { data, error } = await supabase
        .from("events")
        .select("*, club:clubs(*)")
        .eq("slug", slug)
        .eq("is_deleted", false)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      return data as CampusEvent;
    } catch {
      return null;
    }
  }
);

