"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Plus,
  Edit3,
  Trash2,
  RotateCcw,
  UserPlus,
  ShieldAlert,
  Building2,
  LogOut,
  ExternalLink,
  Layers,
  Copy,
  Check,
  Search,
  KeyRound,
  X,
} from "lucide-react";
import type {
  AdminProfile,
  AdminTier,
  AuditLog,
  CampusEvent,
  Club,
} from "@/types/database";
import {
  computeEventStatus,
  formatEditorialDateTime,
} from "@/lib/event-status";
import { StatusPill } from "@/components/StatusPill";
import { EventEditorModal } from "@/components/admin/EventEditorModal";

type AdminTab = "events" | "team" | "clubs" | "trash" | "audit";

interface AdminDashboardClientProps {
  profile: AdminProfile;
  initialEvents: CampusEvent[];
  initialClubs: Club[];
  initialManagedAdmins: AdminProfile[];
  // Strictly undefined for Tier 2, 3, and 4
  initialAuditLogs?: AuditLog[];
}

const TIER_LABELS: Record<AdminTier, string> = {
  1: "Tier 1 · Super Admin",
  2: "Tier 2 · Core Team Staff",
  3: "Tier 3 · Club Lead",
  4: "Tier 4 · Club Sub-Admin",
};

export function AdminDashboardClient({
  profile,
  initialEvents,
  initialClubs,
  initialManagedAdmins,
  initialAuditLogs,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const isTier1 = profile.tier === 1;
  const isTier3 = profile.tier === 3;

  const canAdd = Boolean(profile.can_add);
  const canEdit = Boolean(profile.can_edit);
  const canDelete = Boolean(profile.can_delete);
  const canInvite = isTier1 || isTier3;

  const [activeTab, setActiveTab] = useState<AdminTab>("events");
  const [events, setEvents] = useState<CampusEvent[]>(initialEvents);
  const [clubs, setClubs] = useState<Club[]>(initialClubs);
  const [managedAdmins, setManagedAdmins] =
    useState<AdminProfile[]>(initialManagedAdmins);
  const [auditLogs] = useState<AuditLog[]>(initialAuditLogs ?? []);

  // Editor Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CampusEvent | null>(null);
  const [editorInitialTab, setEditorInitialTab] = useState<"part1" | "part2">(
    "part1"
  );

  // Invite Form State
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteInitialPassword, setInviteInitialPassword] = useState("");
  const [inviteTier, setInviteTier] = useState<AdminTier>(isTier1 ? 3 : 4);
  const [inviteClubId, setInviteClubId] = useState<string>(
    profile.club_id ?? initialClubs[0]?.id ?? ""
  );
  const [inviteCanAdd, setInviteCanAdd] = useState(true);
  const [inviteCanEdit, setInviteCanEdit] = useState(true);
  const [inviteCanDelete, setInviteCanDelete] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteResult, setInviteResult] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Change Password Modal State (All Tiers 1–4)
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // New Club Form State (Tier 1)
  const [clubName, setClubName] = useState("");
  const [clubShortCode, setClubShortCode] = useState("");
  const [clubDescription, setClubDescription] = useState("");
  const [creatingClub, setCreatingClub] = useState(false);
  const [clubError, setClubError] = useState<string | null>(null);

  // Audit Filter (Tier 1)
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("ALL");

  const activeEvents = events.filter((e) => !e.is_deleted);
  const trashedEvents = events.filter((e) => e.is_deleted);

  const visibleTabs: { id: AdminTab; label: string }[] = [
    { id: "events", label: `Events (${activeEvents.length})` },
    ...(canInvite ? [{ id: "team" as const, label: "Team & Invites" }] : []),
    ...(isTier1
      ? [
          { id: "clubs" as const, label: `Clubs (${clubs.length})` },
          { id: "trash" as const, label: `Trash (${trashedEvents.length})` },
          { id: "audit" as const, label: "Secret Audit Logbook" },
        ]
      : []),
  ];

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const handleSoftDelete = async (ev: CampusEvent) => {
    if (!canDelete) return;
    if (
      !window.confirm(
        `Move "${ev.title}" to Trash? Only Tier 1 Super Admins can restore soft-deleted events.`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/admin/events/${ev.id}`, {
      method: "DELETE",
    });

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        deleted_at?: string;
      };
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                is_deleted: true,
                deleted_at: data.deleted_at ?? new Date().toISOString(),
              }
            : item
        )
      );
      router.refresh();
    }
  };

  const handleRestore = async (ev: CampusEvent) => {
    if (!isTier1) return;
    const res = await fetch(`/api/admin/events/${ev.id}/restore`, {
      method: "POST",
    });

    if (res.ok) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? { ...item, is_deleted: false, deleted_at: null }
            : item
        )
      );
      router.refresh();
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteResult(null);
    setInviting(true);

    try {
      const submittedEmail = inviteEmail.trim().toLowerCase();
      const res = await fetch("/api/admin/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: submittedEmail,
          fullName: inviteName.trim(),
          initialPassword: inviteInitialPassword.trim() || undefined,
          tier: isTier3 ? 4 : inviteTier,
          clubId:
            (isTier3 ? profile.club_id : inviteTier === 3 || inviteTier === 4 ? inviteClubId : null),
          canAdd: inviteTier === 1 || inviteTier === 3 ? true : inviteCanAdd,
          canEdit: inviteTier === 1 || inviteTier === 3 ? true : inviteCanEdit,
          canDelete:
            inviteTier === 1 || inviteTier === 3 ? true : inviteCanDelete,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.error || "Invite failed.");
      } else {
        setInviteResult({
          email: data.profile?.email ?? submittedEmail,
          temporaryPassword: data.temporaryPassword,
        });
        setCopiedCreds(false);
        if (data.profile) {
          const savedAdmin = data.profile as AdminProfile;
          setManagedAdmins((prev) => {
            const exists = prev.some((a) => a.id === savedAdmin.id);
            if (exists) {
              return prev.map((a) =>
                a.id === savedAdmin.id ? savedAdmin : a
              );
            }
            return [savedAdmin, ...prev];
          });
        }
        setInviteEmail("");
        setInviteName("");
        setInviteInitialPassword("");
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setInviting(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPasswordError(data.error ?? "Failed to update password.");
      } else {
        setPasswordSuccess(
          "Your password has been updated. Use your new password on next sign-in."
        );
        setNewPassword("");
        setConfirmNewPassword("");
      }
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTier1) return;
    setClubError(null);
    setCreatingClub(true);

    try {
      const res = await fetch("/api/admin/clubs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clubName.trim(),
          short_code: clubShortCode.trim().toUpperCase(),
          description: clubDescription.trim() || null,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        club?: Club;
        error?: string;
      };

      if (!res.ok || !data.club) {
        setClubError(data.error ?? "Failed to add club.");
      } else {
        setClubs((prev) =>
          [...prev, data.club!].sort((a, b) => a.name.localeCompare(b.name))
        );
        setClubName("");
        setClubShortCode("");
        setClubDescription("");
        router.refresh();
      }
    } catch (err) {
      setClubError(err instanceof Error ? err.message : "Failed to add club.");
    } finally {
      setCreatingClub(false);
    }
  };

  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditActionFilter !== "ALL" && log.action_type !== auditActionFilter) {
      return false;
    }
    if (auditSearch.trim()) {
      const q = auditSearch.trim().toLowerCase();
      const hay = [
        log.actor_name,
        log.actor_email,
        log.invited_by_name ?? "",
        log.invited_by_email ?? "",
        log.action_summary,
        log.action_type,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Desk Masthead */}
      <header
        className="news-card mb-6 p-5 sm:p-6"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span
                className="font-mono-meta px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
                style={{ backgroundColor: "var(--accent-crimson)" }}
              >
                {TIER_LABELS[profile.tier]}
              </span>
              {profile.club && (
                <span
                  className="font-mono-meta border px-2 py-0.5 text-[10px] uppercase tracking-wider"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-hairline)",
                  }}
                >
                  Scoped to: {profile.club.name}
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Editorial Desk · {profile.full_name}
            </h1>
            <p
              className="font-mono-meta mt-1 text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              {profile.email} · Permissions: [Add: {canAdd ? "YES" : "NO"}]
              [Edit: {canEdit ? "YES" : "NO"}] [Delete:{" "}
              {canDelete ? "YES" : "NO"}]
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canAdd && (
              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setEditorInitialTab("part1");
                  setEditorOpen(true);
                }}
                className="font-mono-meta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--accent-crimson)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Event</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPasswordError(null);
                setPasswordSuccess(null);
                setPasswordModalOpen(true);
              }}
              className="font-mono-meta inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs uppercase tracking-wider hover:opacity-80 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-hairline)",
              }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="font-mono-meta inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs uppercase tracking-wider hover:opacity-80 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-hairline)",
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs with layoutId Pill */}
      <div
        className="mb-6 flex flex-wrap items-center gap-1 border p-1"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-hairline)",
        }}
      >
        {visibleTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="font-mono-meta relative px-3.5 py-2 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer"
              style={{
                color: active ? "#FFFFFF" : "var(--text-muted)",
              }}
            >
              {active && (
                <motion.span
                  layoutId="admin-desk-tab-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 z-0"
                  style={{
                    backgroundColor:
                      tab.id === "audit"
                        ? "var(--accent-amber)"
                        : "var(--accent-crimson)",
                  }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: EVENTS MANAGER                                               */}
      {/* =================================================================== */}
      {activeTab === "events" && (
        <section className="space-y-3">
          {activeEvents.length === 0 ? (
            <div className="news-card p-8 text-center">
              <p className="font-display text-base font-semibold">
                No events under your desk scope yet.
              </p>
              {canAdd && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setEditorInitialTab("part1");
                    setEditorOpen(true);
                  }}
                  className="font-mono-meta mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-wider text-white cursor-pointer"
                  style={{ backgroundColor: "var(--accent-crimson)" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create First Event
                </button>
              )}
            </div>
          ) : (
            activeEvents.map((ev) => {
              const status = computeEventStatus(ev);
              return (
                <div
                  key={ev.id}
                  className="news-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono-meta border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-hairline)",
                        }}
                      >
                        {ev.club?.name ?? "Club"}
                      </span>
                      <span
                        className="font-mono-meta border px-2 py-0.5 text-[10px] uppercase tracking-wider"
                        style={{
                          borderColor: "var(--border-hairline)",
                          color: "var(--text-muted)",
                        }}
                      >
                        {ev.category}
                      </span>
                      <StatusPill status={status} compact />
                      {ev.has_recap && (
                        <span
                          className="font-mono-meta inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--status-tonight-bg)",
                            color: "var(--status-tonight-text)",
                          }}
                        >
                          <Layers className="h-3 w-3" />
                          Part 2 Recap Live
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold">
                      {ev.title}
                    </h3>
                    <p
                      className="font-mono-meta text-[11px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatEditorialDateTime(ev.event_date)} · {ev.venue}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={
                        ev.has_recap
                          ? `/events/${ev.slug}?view=recap`
                          : `/events/${ev.slug}`
                      }
                      target="_blank"
                      className="font-mono-meta inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wider hover:opacity-80"
                      style={{ borderColor: "var(--border-hairline)" }}
                    >
                      <span>View</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>

                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(ev);
                            setEditorInitialTab("part1");
                            setEditorOpen(true);
                          }}
                          className="font-mono-meta inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wider hover:opacity-80 cursor-pointer"
                          style={{ borderColor: "var(--border-hairline)" }}
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(ev);
                            setEditorInitialTab("part2");
                            setEditorOpen(true);
                          }}
                          className="font-mono-meta inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider cursor-pointer"
                          style={{
                            borderColor: "var(--accent-amber)",
                            color: "var(--accent-amber)",
                          }}
                        >
                          <Layers className="h-3 w-3" />
                          <span>{ev.has_recap ? "Edit Recap" : "Add Recap"}</span>
                        </button>
                      </>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleSoftDelete(ev)}
                        className="font-mono-meta inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wider text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
                        style={{ borderColor: "var(--border-hairline)" }}
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* TAB 2: TEAM & INVITES (Tier 1 & Tier 3 ONLY)                        */}
      {/* =================================================================== */}
      {activeTab === "team" && canInvite && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Invite Form */}
          <form
            onSubmit={handleInviteSubmit}
            className="news-card p-5 space-y-4 lg:col-span-5"
          >
            <div
              className="border-b pb-3"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <div className="flex items-center gap-2">
                <UserPlus
                  className="h-4 w-4"
                  style={{ color: "var(--accent-crimson)" }}
                />
                <h2 className="font-display text-lg font-bold">
                  {isTier1
                    ? "Invite Core Staff or Club Lead"
                    : "Invite Club Sub-Admin (Tier 4)"}
                </h2>
              </div>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {isTier1
                  ? "Issues a Supabase Auth invite tied to exact role tier and permission checkboxes."
                  : `New Sub-Admin will be locked strictly to ${profile.club?.name}.`}
              </p>
            </div>

            {inviteError && (
              <div className="border border-red-400 bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
                {inviteError}
              </div>
            )}

            {inviteResult && (
              <div className="border border-emerald-400 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200 space-y-2.5">
                <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider">
                  Account Provisioned · Ready to Sign In
                </p>
                <div className="font-mono-meta space-y-1 text-[11px] break-all">
                  <p>
                    <span className="opacity-75">Email: </span>
                    <strong>{inviteResult.email}</strong>
                  </p>
                  <p>
                    <span className="opacity-75">Temporary Password: </span>
                    <code>{inviteResult.temporaryPassword}</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `Email: ${inviteResult.email}\nTemporary Password: ${inviteResult.temporaryPassword}`
                    );
                    setCopiedCreds(true);
                    setTimeout(() => setCopiedCreds(false), 2000);
                  }}
                  className="font-mono-meta inline-flex items-center gap-1.5 border border-emerald-600 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                >
                  {copiedCreds ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {copiedCreds ? "Copied!" : "Copy Credentials"}
                  </span>
                </button>
              </div>
            )}

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Karthik Subramanian"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Campus Email *
              </label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="karthik@ch.students.amrita.edu"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Initial Password (auto-generated if blank)
              </label>
              <input
                type="text"
                value={inviteInitialPassword}
                onChange={(e) => setInviteInitialPassword(e.target.value)}
                placeholder="Leave blank for secure 12-char password"
                minLength={8}
                className="font-mono-meta w-full border px-3 py-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            {isTier1 && (
              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Role Tier *
                </label>
                <select
                  value={inviteTier}
                  onChange={(e) =>
                    setInviteTier(Number(e.target.value) as AdminTier)
                  }
                  className="w-full border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                >
                  <option value={2}>Tier 2 · Core Team Staff (Global)</option>
                  <option value={3}>Tier 3 · Club Lead (1 Club)</option>
                  <option value={1}>Tier 1 · Super Admin (Full Access)</option>
                </select>
              </div>
            )}

            {((isTier1 && (inviteTier === 3 || inviteTier === 4)) || isTier3) && (
              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Assigned Club *
                </label>
                <select
                  disabled={isTier3}
                  value={isTier3 ? profile.club_id ?? "" : inviteClubId}
                  onChange={(e) => setInviteClubId(e.target.value)}
                  className="w-full border px-3 py-2 text-sm focus:outline-none disabled:opacity-70"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                >
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Granular Permission Checkboxes for Tier 2 & Tier 4 */}
            {(isTier3 || inviteTier === 2 || inviteTier === 4) && (
              <div
                className="border p-3.5 space-y-2"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              >
                <p className="font-mono-meta text-[10px] font-semibold uppercase tracking-wider">
                  Event Permission Checkboxes
                </p>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteCanAdd}
                    onChange={(e) => setInviteCanAdd(e.target.checked)}
                    className="accent-[#9E1B32]"
                  />
                  <span>Can Add New Events (Part 1)</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteCanEdit}
                    onChange={(e) => setInviteCanEdit(e.target.checked)}
                    className="accent-[#9E1B32]"
                  />
                  <span>Can Edit Events &amp; Publish Part 2 Recaps</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteCanDelete}
                    onChange={(e) => setInviteCanDelete(e.target.checked)}
                    className="accent-[#9E1B32]"
                  />
                  <span>Can Soft-Delete Events</span>
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={inviting}
              className="font-mono-meta w-full py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: "var(--accent-crimson)" }}
            >
              {inviting ? "Dispatching Invite..." : "Send RBAC Invite"}
            </button>
          </form>

          {/* Existing Roster */}
          <div className="news-card p-5 lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-bold">
              Authorized Newsroom Roster ({managedAdmins.length})
            </h2>
            <div
              className="divide-y border"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              {managedAdmins.map((admin) => (
                <div
                  key={admin.id}
                  className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold">
                        {admin.full_name}
                      </span>
                      <span
                        className="font-mono-meta border px-1.5 py-0.5 text-[10px] uppercase tracking-wider"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-hairline)",
                        }}
                      >
                        Tier {admin.tier}
                      </span>
                      {admin.club && (
                        <span
                          className="font-mono-meta text-[10px] uppercase tracking-wider"
                          style={{ color: "var(--accent-crimson)" }}
                        >
                          {admin.club.short_code}
                        </span>
                      )}
                    </div>
                    <p
                      className="font-mono-meta text-[11px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {admin.email}
                    </p>
                  </div>

                  <div
                    className="font-mono-meta flex items-center gap-1.5 text-[10px] uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <span className="border px-1.5 py-0.5" style={{ borderColor: "var(--border-hairline)" }}>
                      ADD:{admin.tier === 1 || admin.tier === 3 || admin.can_add ? "Y" : "N"}
                    </span>
                    <span className="border px-1.5 py-0.5" style={{ borderColor: "var(--border-hairline)" }}>
                      EDIT:{admin.tier === 1 || admin.tier === 3 || admin.can_edit ? "Y" : "N"}
                    </span>
                    <span className="border px-1.5 py-0.5" style={{ borderColor: "var(--border-hairline)" }}>
                      DEL:{admin.tier === 1 || admin.tier === 3 || admin.can_delete ? "Y" : "N"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: MASTER CLUBS MANAGER (Tier 1 ONLY)                           */}
      {/* =================================================================== */}
      {activeTab === "clubs" && isTier1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateClub}
            className="news-card p-5 space-y-4 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--border-hairline)" }}>
              <Building2
                className="h-4 w-4"
                style={{ color: "var(--accent-crimson)" }}
              />
              <h2 className="font-display text-lg font-bold">
                Add Campus Club / Society
              </h2>
            </div>

            {clubError && (
              <div className="border border-red-400 bg-red-50 p-3 text-xs text-red-800">
                {clubError}
              </div>
            )}

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Club Name *
              </label>
              <input
                type="text"
                required
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder="Amrita Coding Collective"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Short Code *
              </label>
              <input
                type="text"
                required
                value={clubShortCode}
                onChange={(e) => setClubShortCode(e.target.value)}
                placeholder="ACC"
                className="font-mono-meta w-full border px-3 py-2 text-xs uppercase focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Description
              </label>
              <textarea
                rows={3}
                value={clubDescription}
                onChange={(e) => setClubDescription(e.target.value)}
                placeholder="Brief mandate of the student club..."
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={creatingClub}
              className="font-mono-meta w-full py-2.5 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent-crimson)" }}
            >
              {creatingClub ? "Adding Club..." : "Create Master Club"}
            </button>
          </form>

          <div className="news-card p-5 lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-bold">
              Master Club Directory ({clubs.length})
            </h2>
            <div
              className="divide-y border"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              {clubs.map((club) => (
                <div
                  key={club.id}
                  className="p-3.5"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold">
                      {club.name}
                    </span>
                    <span
                      className="font-mono-meta border px-2 py-0.5 text-[10px] uppercase tracking-wider"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-hairline)",
                      }}
                    >
                      {club.short_code}
                    </span>
                  </div>
                  {club.description && (
                    <p
                      className="mt-1 text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {club.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: SOFT-DELETED TRASH & RESTORE (Tier 1 ONLY)                   */}
      {/* =================================================================== */}
      {activeTab === "trash" && isTier1 && (
        <section className="space-y-3">
          {trashedEvents.length === 0 ? (
            <div className="news-card p-8 text-center">
              <p className="font-display text-base font-semibold">
                Trash is empty
              </p>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Soft-deleted events appear here for Tier 1 Super Admin review
                and restoration.
              </p>
            </div>
          ) : (
            trashedEvents.map((ev) => (
              <div
                key={ev.id}
                className="news-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span
                    className="font-mono-meta text-[10px] uppercase tracking-wider"
                    style={{ color: "var(--accent-crimson)" }}
                  >
                    SOFT-DELETED · {ev.club?.name}
                  </span>
                  <h3 className="font-display text-base font-bold">
                    {ev.title}
                  </h3>
                  <p
                    className="font-mono-meta text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Deleted{" "}
                    {ev.deleted_at
                      ? formatEditorialDateTime(ev.deleted_at)
                      : "recently"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRestore(ev)}
                  className="font-mono-meta inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  style={{
                    borderColor: "var(--accent-crimson)",
                    color: "var(--accent-crimson)",
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore Event</span>
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* TAB 5: SECRET TIER 1-ONLY AUDIT LOGBOOK                             */}
      {/* =================================================================== */}
      {activeTab === "audit" && isTier1 && (
        <section className="news-card overflow-hidden">
          <div
            className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-hairline)",
            }}
          >
            <div className="flex items-center gap-2">
              <ShieldAlert
                className="h-4 w-4"
                style={{ color: "var(--accent-amber)" }}
              />
              <div>
                <h2 className="font-display text-base font-bold">
                  Secret Tier 1 Audit Logbook
                </h2>
                <p
                  className="font-mono-meta text-[10px] uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Hidden &amp; RLS-Blocked from Tiers 2, 3, and 4 · Immutable
                  Database Trail
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search actor, inviter, summary..."
                  className="border py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>

              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="font-mono-meta border px-2.5 py-1.5 text-[11px] uppercase focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-hairline)",
                }}
              >
                <option value="ALL">All Actions</option>
                <option value="CREATE_EVENT">CREATE_EVENT</option>
                <option value="EDIT_EVENT">EDIT_EVENT</option>
                <option value="ADD_RECAP">ADD_RECAP</option>
                <option value="SOFT_DELETE_EVENT">SOFT_DELETE_EVENT</option>
                <option value="RESTORE_EVENT">RESTORE_EVENT</option>
                <option value="INVITE_USER">INVITE_USER</option>
                <option value="MANAGE_CLUB">MANAGE_CLUB</option>
                <option value="CHANGE_PASSWORD">CHANGE_PASSWORD</option>
              </select>
            </div>
          </div>

          {filteredAuditLogs.length === 0 ? (
            <div className="p-8 text-center">
              <p
                className="font-mono-meta text-xs uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                No audit entries recorded yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr
                    className="font-mono-meta border-b text-[10px] uppercase tracking-wider"
                    style={{
                      borderColor: "var(--border-hairline)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Invited By</th>
                    <th className="px-4 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  {filteredAuditLogs.map((log) => (
                    <tr
                      key={log.id}
                      style={{ borderColor: "var(--border-hairline)" }}
                    >
                      <td
                        className="font-mono-meta whitespace-nowrap px-4 py-3 text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatEditorialDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="font-mono-meta border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border-hairline)",
                          }}
                        >
                          {log.action_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{log.actor_name}</p>
                        <p
                          className="font-mono-meta text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {log.actor_email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {log.invited_by_name ? (
                          <>
                            <p className="font-medium">
                              {log.invited_by_name}
                            </p>
                            <p
                              className="font-mono-meta text-[10px]"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {log.invited_by_email}
                            </p>
                          </>
                        ) : (
                          <span
                            className="font-mono-meta text-[10px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Root Seed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p>{log.action_summary}</p>
                        {log.club?.short_code && (
                          <span
                            className="font-mono-meta text-[10px]"
                            style={{ color: "var(--accent-crimson)" }}
                          >
                            Club: {log.club.short_code}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Event Create / Edit / Recap Modal */}
      {editorOpen && (
        <EventEditorModal
          profile={profile}
          clubs={clubs}
          editingEvent={editingEvent}
          initialTab={editorInitialTab}
          onClose={() => setEditorOpen(false)}
          onSaved={(savedEvent) => {
            setEvents((prev) => {
              const exists = prev.some((e) => e.id === savedEvent.id);
              if (exists) {
                return prev.map((e) =>
                  e.id === savedEvent.id ? savedEvent : e
                );
              }
              return [savedEvent, ...prev];
            });
            setEditorOpen(false);
            router.refresh();
          }}
        />
      )}

      {/* Self-Serve Change Password Modal (All Tiers 1–4) */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="news-card w-full max-w-md overflow-hidden"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <div
              className="flex items-center justify-between border-b px-5 py-4"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <div>
                <span
                  className="font-mono-meta block text-[10px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "var(--accent-crimson)" }}
                >
                  Account Security
                </span>
                <h2 className="font-display text-lg font-bold">
                  Change Password
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="border p-1.5 hover:opacity-75 cursor-pointer"
                style={{ borderColor: "var(--border-hairline)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleChangePasswordSubmit}
              className="p-5 space-y-4"
            >
              <p
                className="font-mono-meta text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                Signed in as <strong>{profile.email}</strong>
              </p>

              {passwordError && (
                <div className="border border-red-400 bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
                  {passwordError}
                </div>
              )}

              {passwordSuccess && (
                <div className="border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                  {passwordSuccess}
                </div>
              )}

              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  New Password (min 8 characters) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>

              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>

              <div
                className="flex items-center justify-end gap-2.5 border-t pt-4"
                style={{ borderColor: "var(--border-hairline)" }}
              >
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="font-mono-meta border px-4 py-2 text-xs uppercase tracking-wider cursor-pointer"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="font-mono-meta px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: "var(--accent-crimson)" }}
                >
                  {changingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

