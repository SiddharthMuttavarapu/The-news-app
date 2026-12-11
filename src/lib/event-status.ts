import type { CampusEvent, EventStatus } from "@/types/database";

const IST_TIMEZONE = "Asia/Kolkata";

function getIstDateParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date); // YYYY-MM-DD
}

export function computeEventStatus(
  event: Pick<CampusEvent, "event_date" | "registration_deadline" | "has_recap">,
  now: Date = new Date()
): EventStatus {
  if (event.has_recap) {
    return "COMPLETED";
  }

  const eventTime = new Date(event.event_date).getTime();
  const deadlineTime = new Date(event.registration_deadline).getTime();
  const nowTime = now.getTime();

  if (nowTime >= eventTime) {
    return "COMPLETED";
  }

  if (nowTime > deadlineTime) {
    return "REGISTRATIONS CLOSED";
  }

  const sameIstDay =
    getIstDateParts(new Date(deadlineTime)) === getIstDateParts(now);
  const hoursRemaining = (deadlineTime - nowTime) / (1000 * 60 * 60);

  if (sameIstDay || hoursRemaining <= 12) {
    return "CLOSING TONIGHT";
  }

  return "OPEN";
}

export function isRegistrationOpen(
  event: Pick<CampusEvent, "event_date" | "registration_deadline" | "has_recap">,
  now: Date = new Date()
): boolean {
  const status = computeEventStatus(event, now);
  return status === "OPEN" || status === "CLOSING TONIGHT";
}

export function formatEditorialDate(isoString: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(isoString));
}

export function formatEditorialDateTime(isoString: string): string {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(isoString)) + " IST"
  );
}

export function formatMastheadDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(now)
    .toUpperCase();
}

export function formatRelativePulse(
  isoString: string,
  now: Date = new Date()
): string {
  const diffMs = new Date(isoString).getTime() - now.getTime();
  const absHours = Math.round(Math.abs(diffMs) / (1000 * 60 * 60));
  const absDays = Math.round(Math.abs(diffMs) / (1000 * 60 * 60 * 24));

  if (diffMs >= 0) {
    if (absHours < 1) return "Starting soon";
    if (absHours < 24) return `In ${absHours}h`;
    return `In ${absDays}d`;
  } else {
    if (absHours < 1) return "Just published";
    if (absHours < 24) return `${absHours}h ago`;
    return `${absDays}d ago`;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface FeedItem {
  event: CampusEvent;
  kind: "recap" | "upcoming";
  status: EventStatus;
  href: string;
}

/**
 * Computes the effective dispatch activity timestamp (ms) for homepage feed sorting.
 * Uses the newest of `recap_published_at` / `updated_at` (when a recap is published)
 * and `created_at`, so newly created events or freshly published recaps always
 * jump to position #1 instead of being buried behind older seeded posts.
 */
export function getEffectiveDispatchTimestamp(event: CampusEvent): number {
  const createdMs = new Date(event.created_at).getTime();
  if (!event.has_recap) {
    return createdMs;
  }
  const recapMs = new Date(
    event.recap_published_at ?? event.updated_at
  ).getTime();
  const updatedMs = new Date(event.updated_at).getTime();
  return Math.max(createdMs, recapMs, updatedMs);
}

/**
 * Orders the Main Page (/) Live Feed by latest dispatch activity descending,
 * with event_date as a secondary tie-breaker.
 */
export function buildLiveFeed(
  events: CampusEvent[],
  now: Date = new Date()
): FeedItem[] {
  const nowMs = now.getTime();

  const activePulses = events.filter((ev) => {
    if (ev.is_deleted) return false;
    if (ev.has_recap) return true;
    return new Date(ev.event_date).getTime() >= nowMs;
  });

  activePulses.sort((a, b) => {
    const diff =
      getEffectiveDispatchTimestamp(b) - getEffectiveDispatchTimestamp(a);
    if (diff !== 0) return diff;
    return new Date(a.event_date).getTime() - new Date(b.event_date).getTime();
  });

  return activePulses.map((event) => ({
    event,
    kind: event.has_recap ? ("recap" as const) : ("upcoming" as const),
    status: computeEventStatus(event, now),
    href: event.has_recap
      ? `/events/${event.slug}?view=recap`
      : `/events/${event.slug}`,
  }));
}

