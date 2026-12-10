"use client";

import { useState } from "react";
import { X, Plus, Trash2, Save, Loader2 } from "lucide-react";
import {
  EVENT_CATEGORIES,
  type AdminProfile,
  type CampusEvent,
  type Club,
  type EventCategory,
  type WinnerEntry,
} from "@/types/database";
import { slugify } from "@/lib/event-status";
import { createClient } from "@/lib/supabase/client";
import { WebPImageUploader } from "@/components/admin/WebPImageUploader";

interface EventEditorModalProps {
  profile: AdminProfile;
  clubs: Club[];
  editingEvent: CampusEvent | null;
  initialTab?: "part1" | "part2";
  onClose: () => void;
  onSaved: (event: CampusEvent) => void;
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function EventEditorModal({
  profile,
  clubs,
  editingEvent,
  initialTab = "part1",
  onClose,
  onSaved,
}: EventEditorModalProps) {
  const isClubLocked = profile.tier === 3 || profile.tier === 4;
  const defaultClubId = isClubLocked
    ? profile.club_id ?? ""
    : editingEvent?.club_id ?? clubs[0]?.id ?? "";

  const [tab, setTab] = useState<"part1" | "part2">(initialTab);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Part 1 State
  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [slug, setSlug] = useState(editingEvent?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(editingEvent));
  const [clubId, setClubId] = useState(defaultClubId);
  const [category, setCategory] = useState<EventCategory>(
    editingEvent?.category ?? "Hackathon"
  );
  const [eventDate, setEventDate] = useState(
    toDatetimeLocal(editingEvent?.event_date)
  );
  const [regDeadline, setRegDeadline] = useState(
    toDatetimeLocal(editingEvent?.registration_deadline)
  );
  const [venue, setVenue] = useState(editingEvent?.venue ?? "");
  const [posterUrls, setPosterUrls] = useState<string[]>(
    editingEvent?.poster_url ? [editingEvent.poster_url] : []
  );
  const [description, setDescription] = useState(
    editingEvent?.description ?? ""
  );
  const [registrationUrl, setRegistrationUrl] = useState(
    editingEvent?.registration_url ?? ""
  );

  // Part 2 State
  const [hasRecap, setHasRecap] = useState(editingEvent?.has_recap ?? false);
  const [recapHeadline, setRecapHeadline] = useState(
    editingEvent?.recap_headline ?? ""
  );
  const [recapWriteup, setRecapWriteup] = useState(
    editingEvent?.recap_writeup ?? ""
  );
  const [winnersList, setWinnersList] = useState<WinnerEntry[]>(
    editingEvent?.winners_list ?? []
  );
  const [duringPhotos, setDuringPhotos] = useState<string[]>(
    editingEvent?.during_photos ?? []
  );
  const [afterPhotos, setAfterPhotos] = useState<string[]>(
    editingEvent?.after_photos ?? []
  );

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched && !editingEvent) {
      setSlug(slugify(val));
    }
  };

  const addWinnerRow = () => {
    setWinnersList((prev) => [
      ...prev,
      { position: "", name: "", detail: "" },
    ]);
  };

  const updateWinnerRow = (
    idx: number,
    field: keyof WinnerEntry,
    val: string
  ) => {
    setWinnersList((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const removeWinnerRow = (idx: number) => {
    setWinnersList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !slug.trim() || !clubId || !eventDate || !regDeadline || !venue.trim() || !description.trim()) {
      setError("Please complete all required Part 1 fields.");
      setTab("part1");
      return;
    }

    if (hasRecap && (!recapHeadline.trim() || !recapWriteup.trim())) {
      setError("Part 2 Recap requires both a Recap Headline and Writeup.");
      setTab("part2");
      return;
    }

    setSaving(true);

    try {
      const supabase = createClient();
      const cleanedWinners = winnersList.filter(
        (w) => w.position.trim() || w.name.trim()
      );

      const payload = {
        title: title.trim(),
        slug: slugify(slug),
        club_id: clubId,
        category,
        event_date: new Date(eventDate).toISOString(),
        registration_deadline: new Date(regDeadline).toISOString(),
        venue: venue.trim(),
        poster_url: posterUrls[0] ?? null,
        description: description.trim(),
        registration_url: registrationUrl.trim() || null,
        has_recap: hasRecap,
        recap_headline: hasRecap ? recapHeadline.trim() : null,
        recap_writeup: hasRecap ? recapWriteup.trim() : null,
        winners_list: hasRecap ? cleanedWinners : [],
        during_photos: hasRecap ? duringPhotos : [],
        after_photos: hasRecap ? afterPhotos : [],
        recap_published_at: hasRecap
          ? editingEvent?.recap_published_at ?? new Date().toISOString()
          : null,
        updated_by: profile.id,
      };

      if (editingEvent) {
        const { data, error: updateErr } = await supabase
          .from("events")
          .update(payload)
          .eq("id", editingEvent.id)
          .select("*, club:clubs(*)")
          .single();

        if (updateErr) throw new Error(updateErr.message);
        onSaved(data as CampusEvent);
      } else {
        const { data, error: insertErr } = await supabase
          .from("events")
          .insert({
            ...payload,
            created_by: profile.id,
          })
          .select("*, club:clubs(*)")
          .single();

        if (insertErr) throw new Error(insertErr.message);
        onSaved(data as CampusEvent);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save event.");
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div
        className="news-card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        {/* Modal Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          <div>
            <span
              className="font-mono-meta block text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--accent-crimson)" }}
            >
              {editingEvent ? "Update Event Thread" : "New Event Dispatch"}
            </span>
            <h2 className="font-display text-lg font-bold">
              {editingEvent ? editingEvent.title : "Create Part 1 Announcement"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="border p-1.5 hover:opacity-75 cursor-pointer"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Part 1 / Part 2 Switcher */}
        <div
          className="grid grid-cols-2 border-b"
          style={{
            borderColor: "var(--border-hairline)",
            backgroundColor: "var(--bg-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => setTab("part1")}
            className="font-mono-meta border-r py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
            style={{
              borderColor: "var(--border-hairline)",
              backgroundColor:
                tab === "part1" ? "var(--bg-card)" : "transparent",
              color:
                tab === "part1"
                  ? "var(--accent-crimson)"
                  : "var(--text-muted)",
            }}
          >
            01 · Pre-Event Announcement
          </button>
          <button
            type="button"
            onClick={() => setTab("part2")}
            className="font-mono-meta py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor:
                tab === "part2" ? "var(--bg-card)" : "transparent",
              color:
                tab === "part2" ? "var(--accent-amber)" : "var(--text-muted)",
            }}
          >
            02 · Post-Event Recap {hasRecap ? "(Active)" : "(Draft)"}
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
        >
          {error && (
            <div className="border border-red-400 bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {tab === "part1" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Event Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g., Tantrotsav 24-Hour Civic AI Hackathon"
                    className="w-full border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Permanent Thread Slug *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingEvent)}
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="tantrotsav-ai-hack-2026"
                    className="font-mono-meta w-full border px-3 py-2 text-xs focus:outline-none disabled:opacity-60"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Organizing Club *
                  </label>
                  <select
                    required
                    disabled={isClubLocked}
                    value={clubId}
                    onChange={(e) => setClubId(e.target.value)}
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

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Event Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as EventCategory)
                    }
                    className="w-full border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Campus Venue *
                  </label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Academic Block B · 3rd Floor Lab"
                    className="w-full border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Event Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="font-mono-meta w-full border px-3 py-2 text-xs focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>

                <div>
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    Registration Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={regDeadline}
                    onChange={(e) => setRegDeadline(e.target.value)}
                    className="font-mono-meta w-full border px-3 py-2 text-xs focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                    External Registration URL
                  </label>
                  <input
                    type="url"
                    value={registrationUrl}
                    onChange={(e) => setRegistrationUrl(e.target.value)}
                    placeholder="https://forms.office.com/..."
                    className="w-full border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-hairline)",
                    }}
                  />
                </div>
              </div>

              <WebPImageUploader
                clubId={clubId}
                eventSlug={slug || "new-event"}
                folder="poster"
                multiple={false}
                value={posterUrls}
                onChange={setPosterUrls}
                label="Event Poster Image"
                hint="Max 1600px · Compressed to ~250KB WebP"
              />

              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Description, Rules &amp; Schedule *
                </label>
                <textarea
                  required
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe format, eligibility, rules, and speaker details..."
                  className="w-full border px-3 py-2 text-sm leading-relaxed focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Toggle Part 2 Publication */}
              <label
                className="flex cursor-pointer items-center justify-between border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              >
                <div>
                  <span className="font-display block text-sm font-bold">
                    Publish Part 2 Post-Event Recap
                  </span>
                  <span
                    className="text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Pushes this thread back to the top of the Live Feed as a
                    Fresh Recap Card.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={hasRecap}
                  onChange={(e) => setHasRecap(e.target.checked)}
                  className="h-4 w-4 accent-[#9E1B32]"
                />
              </label>

              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Recap Headline {hasRecap ? "*" : ""}
                </label>
                <input
                  type="text"
                  value={recapHeadline}
                  onChange={(e) => setRecapHeadline(e.target.value)}
                  placeholder="e.g., Team KaveriGrid Claims Top Prize with Offline Microgrid Predictor"
                  className="w-full border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>

              <div>
                <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                  Post-Event Writeup (&quot;How it went&quot;){" "}
                  {hasRecap ? "*" : ""}
                </label>
                <textarea
                  rows={5}
                  value={recapWriteup}
                  onChange={(e) => setRecapWriteup(e.target.value)}
                  placeholder="Summarize turnout, highlights, jury feedback, and memorable moments..."
                  className="w-full border px-3 py-2 text-sm leading-relaxed focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              </div>

              {/* Winners / Key Results List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider">
                    Winners &amp; Key Results
                  </label>
                  <button
                    type="button"
                    onClick={addWinnerRow}
                    className="font-mono-meta inline-flex items-center gap-1 border px-2.5 py-1 text-[10px] uppercase tracking-wider cursor-pointer"
                    style={{ borderColor: "var(--border-hairline)" }}
                  >
                    <Plus className="h-3 w-3" />
                    Add Entry
                  </button>
                </div>

                {winnersList.length === 0 ? (
                  <p
                    className="font-mono-meta border p-3 text-xs"
                    style={{
                      borderColor: "var(--border-hairline)",
                      color: "var(--text-muted)",
                    }}
                  >
                    No winners listed yet. Click &quot;Add Entry&quot; to record
                    placements or awards.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {winnersList.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-2 border p-2.5 sm:grid-cols-12"
                        style={{
                          borderColor: "var(--border-hairline)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        <input
                          type="text"
                          value={row.position}
                          onChange={(e) =>
                            updateWinnerRow(idx, "position", e.target.value)
                          }
                          placeholder="1st Place"
                          className="border px-2 py-1.5 text-xs sm:col-span-3"
                          style={{ borderColor: "var(--border-hairline)" }}
                        />
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) =>
                            updateWinnerRow(idx, "name", e.target.value)
                          }
                          placeholder="Team / Winner Name"
                          className="border px-2 py-1.5 text-xs sm:col-span-4"
                          style={{ borderColor: "var(--border-hairline)" }}
                        />
                        <input
                          type="text"
                          value={row.detail ?? ""}
                          onChange={(e) =>
                            updateWinnerRow(idx, "detail", e.target.value)
                          }
                          placeholder="Members / Dept / Project"
                          className="border px-2 py-1.5 text-xs sm:col-span-4"
                          style={{ borderColor: "var(--border-hairline)" }}
                        />
                        <button
                          type="button"
                          onClick={() => removeWinnerRow(idx)}
                          className="flex items-center justify-center border p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer sm:col-span-1"
                          style={{ borderColor: "var(--border-hairline)" }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <WebPImageUploader
                clubId={clubId}
                eventSlug={slug || "new-event"}
                folder="during"
                multiple
                value={duringPhotos}
                onChange={setDuringPhotos}
                label="During-Event Photos Gallery"
                hint="Auto-compressed to ~250KB WebP"
              />

              <WebPImageUploader
                clubId={clubId}
                eventSlug={slug || "new-event"}
                folder="after"
                multiple
                value={afterPhotos}
                onChange={setAfterPhotos}
                label="After-Event & Closing Photos Gallery"
                hint="First photo becomes Recap cover"
              />
            </div>
          )}

          {/* Modal Footer */}
          <div
            className="flex items-center justify-end gap-3 border-t pt-4"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <button
              type="button"
              onClick={onClose}
              className="font-mono-meta border px-4 py-2 text-xs uppercase tracking-wider cursor-pointer"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="font-mono-meta inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: "var(--accent-crimson)" }}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? "Saving Thread..." : "Save Event Thread"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

