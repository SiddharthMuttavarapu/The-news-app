export const EVENT_CATEGORIES = [
  "Hackathon",
  "Workshop",
  "Cultural",
  "Sports",
  "Tech Talk / Seminar",
  "Competition",
  "Social / Fest",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type EventStatus =
  | "OPEN"
  | "CLOSING TONIGHT"
  | "REGISTRATIONS CLOSED"
  | "COMPLETED";

export type AdminTier = 1 | 2 | 3 | 4;

export type AuditActionType =
  | "CREATE_EVENT"
  | "EDIT_EVENT"
  | "ADD_RECAP"
  | "SOFT_DELETE_EVENT"
  | "RESTORE_EVENT"
  | "INVITE_USER"
  | "MANAGE_CLUB"
  | "CHANGE_PASSWORD";

export interface Club {
  id: string;
  name: string;
  slug: string;
  short_code: string;
  description: string | null;
  accent_color: string;
  created_at: string;
}

export interface WinnerEntry {
  position: string;
  name: string;
  detail?: string;
}

export interface CampusEvent {
  id: string;
  slug: string;
  title: string;
  club_id: string;
  club?: Club;
  category: EventCategory;
  event_date: string;
  registration_deadline: string;
  venue: string;
  poster_url: string | null;
  description: string;
  registration_url: string | null;

  // Part 2: Post-Event Recap
  has_recap: boolean;
  recap_headline: string | null;
  recap_writeup: string | null;
  winners_list: WinnerEntry[];
  during_photos: string[];
  after_photos: string[];
  recap_published_at: string | null;

  // Lifecycle & Soft Delete
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminProfile {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  tier: AdminTier;
  club_id: string | null;
  club?: Club | null;
  can_add: boolean;
  can_edit: boolean;
  can_delete: boolean;
  invited_by: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string;
  invited_by_id: string | null;
  invited_by_name: string | null;
  invited_by_email: string | null;
  club_id: string | null;
  club?: Club | null;
  event_id: string | null;
  action_type: AuditActionType;
  action_summary: string;
  metadata: Record<string, unknown>;
}

