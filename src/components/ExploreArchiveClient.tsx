"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Search,
  RotateCcw,
  Calendar,
  MapPin,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import {
  EVENT_CATEGORIES,
  type CampusEvent,
  type Club,
} from "@/types/database";
import {
  computeEventStatus,
  formatEditorialDateTime,
} from "@/lib/event-status";
import { StatusPill } from "@/components/StatusPill";

type StatusFilter = "all" | "upcoming" | "completed_recap";

interface ExploreArchiveClientProps {
  events: CampusEvent[];
  clubs: Club[];
}

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed_recap", label: "Completed (With Recap)" },
];

export function ExploreArchiveClient({
  events,
  clubs,
}: ExploreArchiveClientProps) {
  const [query, setQuery] = useState("");
  const [selectedClub, setSelectedClub] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const hasActiveFilters =
    query.trim() !== "" ||
    selectedClub !== "all" ||
    selectedCategory !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setQuery("");
    setSelectedClub("all");
    setSelectedCategory("all");
    setStatusFilter("all");
  };

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();

    return [...events]
      .sort(
        (a, b) =>
          new Date(b.event_date).getTime() - new Date(a.event_date).getTime()
      )
      .filter((ev) => {
        if (selectedClub !== "all" && ev.club_id !== selectedClub) {
          return false;
        }
        if (selectedCategory !== "all" && ev.category !== selectedCategory) {
          return false;
        }

        const isUpcoming =
          !ev.has_recap && new Date(ev.event_date).getTime() >= now.getTime();
        if (statusFilter === "upcoming" && !isUpcoming) {
          return false;
        }
        if (statusFilter === "completed_recap" && !ev.has_recap) {
          return false;
        }

        if (q) {
          const winnersText = (ev.winners_list ?? [])
            .map((w) => `${w.position} ${w.name} ${w.detail ?? ""}`)
            .join(" ");
          const haystack = [
            ev.title,
            ev.recap_headline ?? "",
            ev.description,
            ev.recap_writeup ?? "",
            ev.venue,
            ev.category,
            ev.club?.name ?? "",
            ev.club?.short_code ?? "",
            winnersText,
          ]
            .join(" ")
            .toLowerCase();

          if (!haystack.includes(q)) {
            return false;
          }
        }

        return true;
      });
  }, [events, query, selectedClub, selectedCategory, statusFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Page Header */}
      <header
        className="mb-6 border-b pb-5"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        <p
          className="font-mono-meta mb-2 text-[11px] uppercase tracking-[0.14em]"
          style={{ color: "var(--accent-crimson)" }}
        >
          Searchable Campus Index · {events.length} Dispatches
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Explore Events &amp; Archive
        </h1>
        <p
          className="mt-1.5 max-w-2xl text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          Filter by organizing society, category, or lifecycle stage, or search
          across announcements, recap headlines, and winning teams.
        </p>
      </header>

      {/* Filter Bar */}
      <section className="news-card mb-8 p-4 sm:p-5 space-y-4">
        {/* Search Input + Status Sliding Pill */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search event titles, recap headlines, winners, venues..."
              className="w-full border py-2.5 pl-9 pr-3 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-hairline)",
                color: "var(--text-ink)",
              }}
            />
          </div>

          {/* Shared-Element layoutId Status Toggle */}
          <div
            className="flex flex-wrap items-center gap-1 border p-1"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-hairline)",
            }}
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className="font-mono-meta relative px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer"
                  style={{
                    color: active ? "#FFFFFF" : "var(--text-muted)",
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="explore-status-pill"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 34,
                      }}
                      className="absolute inset-0 z-0"
                      style={{ backgroundColor: "var(--accent-crimson)" }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Combinable Select Filters + Reset */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="filter-club"
              className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Organizing Club
            </label>
            <select
              id="filter-club"
              value={selectedClub}
              onChange={(e) => setSelectedClub(e.target.value)}
              className="w-full border px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-hairline)",
                color: "var(--text-ink)",
              }}
            >
              <option value="all">All Clubs ({clubs.length})</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Event Category
            </label>
            <select
              id="filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full border px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-hairline)",
                color: "var(--text-ink)",
              }}
            >
              <option value="all">All Categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end justify-between gap-3">
            <span
              className="font-mono-meta text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Showing {filteredEvents.length} of {events.length}
            </span>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="font-mono-meta inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs uppercase tracking-wider transition-opacity disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-hairline)",
                color: "var(--text-ink)",
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>
      </section>

      {/* Results Grid */}
      {filteredEvents.length === 0 ? (
        <div className="news-card p-10 text-center">
          <p className="font-display text-lg font-semibold">
            No matching campus events found
          </p>
          <p
            className="mt-1 text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Try clearing one or more filters or broadening your search query.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="font-mono-meta mt-4 inline-flex items-center gap-1.5 border px-4 py-2 text-xs uppercase tracking-wider cursor-pointer"
            style={{
              borderColor: "var(--border-hairline)",
              color: "var(--accent-crimson)",
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredEvents.map((ev) => {
            const status = computeEventStatus(ev);
            const cover = ev.has_recap
              ? ev.after_photos[0] || ev.during_photos[0] || ev.poster_url
              : ev.poster_url;
            const href = ev.has_recap
              ? `/events/${ev.slug}?view=recap`
              : `/events/${ev.slug}`;

            return (
              <article
                key={ev.id}
                className="news-card group flex flex-col justify-between overflow-hidden"
              >
                <Link href={href} className="flex flex-1 flex-col">
                  {/* Cover */}
                  <div
                    className="relative h-48 overflow-hidden border-b"
                    style={{
                      borderColor: "var(--border-hairline)",
                      backgroundColor: "var(--bg-subtle)",
                    }}
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={ev.title}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <span
                          className="font-mono-meta text-xs uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {ev.club?.short_code ?? "AVV"}
                        </span>
                      </div>
                    )}

                    {ev.has_recap && (
                      <span
                        className="font-mono-meta absolute left-3 top-3 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
                        style={{ backgroundColor: "var(--accent-crimson)" }}
                      >
                        <Layers className="h-3 w-3" />
                        Recap Included
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                        </div>
                        <StatusPill status={status} compact />
                      </div>

                      <h2 className="font-display text-xl font-bold tracking-tight group-hover:underline decoration-1 underline-offset-4">
                        {ev.has_recap && ev.recap_headline
                          ? ev.recap_headline
                          : ev.title}
                      </h2>

                      {ev.has_recap && ev.recap_headline && (
                        <p
                          className="font-mono-meta mt-1 text-[11px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Event: {ev.title}
                        </p>
                      )}
                    </div>

                    <div
                      className="font-mono-meta mt-4 flex items-center justify-between border-t pt-3 text-[11px]"
                      style={{
                        borderColor: "var(--border-hairline)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <div className="space-y-0.5">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3 w-3" />
                          {formatEditorialDateTime(ev.event_date)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3" />
                          {ev.venue}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        style={{ color: "var(--accent-crimson)" }}
                      />
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

