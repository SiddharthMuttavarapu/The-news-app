"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Trophy,
  X,
  ArrowDown,
} from "lucide-react";
import type { CampusEvent } from "@/types/database";
import {
  computeEventStatus,
  formatEditorialDate,
  formatEditorialDateTime,
  isRegistrationOpen,
} from "@/lib/event-status";
import { StatusPill } from "@/components/StatusPill";

interface EventThreadClientProps {
  event: CampusEvent;
  initialViewRecap: boolean;
}

export function EventThreadClient({
  event,
  initialViewRecap,
}: EventThreadClientProps) {
  const now = new Date();
  const status = computeEventStatus(event, now);
  const regOpen = isRegistrationOpen(event, now);

  // Context-Aware Accordion Initial State:
  // 1. ?view=recap & has_recap => Part 1 collapsed, Part 2 expanded
  // 2. Direct URL on completed thread => Both Part 1 and Part 2 expanded
  // 3. Before event (no recap) => Part 1 expanded
  const [part1Open, setPart1Open] = useState<boolean>(
    !(initialViewRecap && event.has_recap)
  );
  const [part2Open, setPart2Open] = useState<boolean>(event.has_recap);
  const [activeSection, setActiveSection] = useState<"part1" | "part2">(
    initialViewRecap && event.has_recap ? "part2" : "part1"
  );
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    if (!event.has_recap) return;

    const handleScroll = () => {
      const p2 = document.getElementById("section-part2");
      if (!p2) return;
      const rect = p2.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.45) {
        setActiveSection("part2");
      } else {
        setActiveSection("part1");
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [event.has_recap]);

  const jumpToSection = (section: "part1" | "part2") => {
    if (section === "part1") {
      setPart1Open(true);
      setActiveSection("part1");
      requestAnimationFrame(() => {
        document
          .getElementById("section-part1")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else {
      setPart2Open(true);
      setActiveSection("part2");
      requestAnimationFrame(() => {
        document
          .getElementById("section-part2")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Breadcrumb & Thread Meta Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="font-mono-meta inline-flex items-center gap-2 text-xs uppercase tracking-wider transition-colors hover:underline"
          style={{ color: "var(--text-muted)" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Live Wire</span>
        </Link>

        <span
          className="font-mono-meta text-[11px] uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          THREAD ID · {event.slug}
        </span>
      </div>

      {/* Thread Header Card */}
      <header className="news-card mb-6 p-5 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-meta inline-flex items-center px-2.5 py-1 text-xs font-semibold uppercase tracking-wider border"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-hairline)",
                color: "var(--text-ink)",
              }}
            >
              {event.club?.name ?? "Campus Society"}
            </span>
            <span
              className="font-mono-meta inline-flex items-center px-2.5 py-1 text-xs uppercase tracking-wider border"
              style={{
                borderColor: "var(--border-hairline)",
                color: "var(--text-muted)",
              }}
            >
              {event.category}
            </span>
          </div>
          <StatusPill status={status} />
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl leading-[1.12]">
          {event.title}
        </h1>

        <div
          className="font-mono-meta mt-5 grid grid-cols-1 gap-3 border-t pt-4 text-xs sm:grid-cols-3"
          style={{
            borderColor: "var(--border-hairline)",
            color: "var(--text-muted)",
          }}
        >
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="text-[10px] uppercase tracking-wider opacity-75">
                Event Schedule
              </p>
              <p style={{ color: "var(--text-ink)" }}>
                {formatEditorialDateTime(event.event_date)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="text-[10px] uppercase tracking-wider opacity-75">
                Reg. Deadline
              </p>
              <p style={{ color: "var(--text-ink)" }}>
                {formatEditorialDateTime(event.registration_deadline)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="text-[10px] uppercase tracking-wider opacity-75">
                Campus Venue
              </p>
              <p style={{ color: "var(--text-ink)" }}>{event.venue}</p>
            </div>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* THREAD CONTAINER WITH VERTICAL TIMELINE CONNECTOR                     */}
      {/* ===================================================================== */}
      <div className="relative">
        {/* PART 1: PRE-EVENT ("BEFORE" / ANNOUNCEMENT) */}
        <section
          id="section-part1"
          className="news-card scroll-mt-20 overflow-hidden"
        >
          {/* Clickable Accordion Header Bar */}
          <button
            type="button"
            onClick={() => setPart1Open((prev) => !prev)}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:opacity-90 cursor-pointer sm:px-6"
            style={{
              backgroundColor: part1Open
                ? "var(--bg-subtle)"
                : "var(--bg-card)",
              borderBottom: part1Open
                ? "1px solid var(--border-hairline)"
                : "none",
            }}
            aria-expanded={part1Open}
          >
            <div className="flex items-center gap-3">
              {part1Open ? (
                <ChevronDown
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--accent-crimson)" }}
                />
              ) : (
                <ChevronRight
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--accent-crimson)" }}
                />
              )}
              <div>
                <span
                  className="font-mono-meta block text-[10px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "var(--accent-crimson)" }}
                >
                  01 · Original Announcement
                </span>
                <span className="font-display text-sm font-semibold sm:text-base">
                  {part1Open
                    ? "Pre-Event Brief, Poster & Registration Details"
                    : "View Original Announcement & Poster"}
                </span>
              </div>
            </div>

            <span
              className="font-mono-meta hidden text-[11px] uppercase tracking-wider sm:inline"
              style={{ color: "var(--text-muted)" }}
            >
              {part1Open ? "Collapse" : "Expand"}
            </span>
          </button>

          {/* Animated Body */}
          <AnimatePresence initial={false}>
            {part1Open && (
              <motion.div
                key="part1-content"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="p-5 sm:p-8 space-y-6">
                  {event.poster_url && (
                    <div
                      className="group relative overflow-hidden border cursor-zoom-in"
                      style={{
                        borderColor: "var(--border-hairline)",
                        backgroundColor: "var(--bg-subtle)",
                      }}
                      onClick={() => setLightboxImage(event.poster_url)}
                    >
                      <img
                        src={event.poster_url}
                        alt={`${event.title} poster`}
                        className="max-h-[460px] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                      />
                    </div>
                  )}

                  <div className="prose-editorial space-y-4">
                    {event.description.split("\n\n").map((para, i) => (
                      <p
                        key={i}
                        className="whitespace-pre-line text-sm leading-relaxed sm:text-base"
                        style={{ color: "var(--text-ink)" }}
                      >
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Registration Action Bar */}
                  <div
                    className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between"
                    style={{ borderColor: "var(--border-hairline)" }}
                  >
                    <div className="font-mono-meta text-xs">
                      <span style={{ color: "var(--text-muted)" }}>
                        DEADLINE:{" "}
                      </span>
                      <span style={{ color: "var(--text-ink)" }}>
                        {formatEditorialDateTime(event.registration_deadline)}
                      </span>
                    </div>

                    {event.registration_url ? (
                      regOpen ? (
                        <a
                          href={event.registration_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-meta inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                          style={{ backgroundColor: "var(--accent-crimson)" }}
                        >
                          <span>Register Now</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="font-mono-meta inline-flex cursor-not-allowed items-center justify-center gap-2 border px-5 py-2.5 text-xs font-semibold uppercase tracking-wider opacity-60"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border-hairline)",
                            color: "var(--text-muted)",
                          }}
                        >
                          <span>
                            {status === "COMPLETED"
                              ? "Event Concluded"
                              : "Registrations Closed"}
                          </span>
                        </button>
                      )
                    ) : (
                      <span
                        className="font-mono-meta text-xs uppercase tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Walk-in / On-Spot Campus Entry
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* ================================================================= */}
        {/* ANIMATED VERTICAL TIMELINE DIVIDER + PART 2 (POST-EVENT RECAP)    */}
        {/* ================================================================= */}
        {event.has_recap && (
          <>
            {/* Animated Vertical Connector Line */}
            <div className="relative flex flex-col items-center py-5">
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                style={{
                  originY: 0,
                  backgroundColor: "var(--border-hairline)",
                }}
                className="h-6 w-[1px]"
              />
              <div
                className="font-mono-meta inline-flex items-center gap-2 border px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-hairline)",
                  color: "var(--accent-amber)",
                }}
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>
                  Event concluded on {formatEditorialDate(event.event_date)}
                  {event.recap_published_at
                    ? ` · Recap filed ${formatEditorialDate(
                        event.recap_published_at
                      )}`
                    : ""}
                </span>
              </div>
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, delay: 0.15, ease: "easeOut" }}
                style={{
                  originY: 0,
                  backgroundColor: "var(--border-hairline)",
                }}
                className="h-6 w-[1px]"
              />
            </div>

            {/* PART 2: POST-EVENT ("AFTER" / RECAP) */}
            <section
              id="section-part2"
              className="news-card scroll-mt-20 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setPart2Open((prev) => !prev)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:opacity-90 cursor-pointer sm:px-6"
                style={{
                  backgroundColor: part2Open
                    ? "var(--bg-subtle)"
                    : "var(--bg-card)",
                  borderBottom: part2Open
                    ? "1px solid var(--border-hairline)"
                    : "none",
                }}
                aria-expanded={part2Open}
              >
                <div className="flex items-center gap-3">
                  {part2Open ? (
                    <ChevronDown
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--accent-amber)" }}
                    />
                  ) : (
                    <ChevronRight
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--accent-amber)" }}
                    />
                  )}
                  <div>
                    <span
                      className="font-mono-meta block text-[10px] font-semibold uppercase tracking-[0.14em]"
                      style={{ color: "var(--accent-amber)" }}
                    >
                      02 · Post-Event Recap &amp; Results
                    </span>
                    <span className="font-display text-sm font-semibold sm:text-base">
                      {event.recap_headline || "Event Recap & Photo Dispatch"}
                    </span>
                  </div>
                </div>

                <span
                  className="font-mono-meta hidden text-[11px] uppercase tracking-wider sm:inline"
                  style={{ color: "var(--text-muted)" }}
                >
                  {part2Open ? "Collapse" : "Expand"}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {part2Open && (
                  <motion.div
                    key="part2-content"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="p-5 sm:p-8 space-y-8">
                      {/* Recap Headline & Writeup */}
                      <div className="space-y-4">
                        {event.recap_headline && (
                          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl leading-[1.15]">
                            {event.recap_headline}
                          </h2>
                        )}
                        {event.recap_writeup &&
                          event.recap_writeup
                            .split("\n\n")
                            .map((para, index) => (
                              <p
                                key={index}
                                className="whitespace-pre-line text-sm leading-relaxed sm:text-base"
                                style={{ color: "var(--text-ink)" }}
                              >
                                {para}
                              </p>
                            ))}
                      </div>

                      {/* Winners / Key Results Ledger */}
                      {event.winners_list && event.winners_list.length > 0 && (
                        <div
                          className="border"
                          style={{ borderColor: "var(--border-hairline)" }}
                        >
                          <div
                            className="flex items-center gap-2 border-b px-4 py-2.5"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              borderColor: "var(--border-hairline)",
                            }}
                          >
                            <Trophy
                              className="h-4 w-4"
                              style={{ color: "var(--accent-amber)" }}
                            />
                            <h3 className="font-mono-meta text-xs font-semibold uppercase tracking-wider">
                              Winners &amp; Key Results
                            </h3>
                          </div>
                          <div
                            className="divide-y"
                            style={{ borderColor: "var(--border-hairline)" }}
                          >
                            {event.winners_list.map((winner, idx) => (
                              <div
                                key={idx}
                                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                                style={{
                                  borderColor: "var(--border-hairline)",
                                }}
                              >
                                <span
                                  className="font-mono-meta text-xs font-semibold uppercase tracking-wider"
                                  style={{ color: "var(--accent-crimson)" }}
                                >
                                  {winner.position}
                                </span>
                                <div className="sm:text-right">
                                  <p className="font-display text-sm font-semibold">
                                    {winner.name}
                                  </p>
                                  {winner.detail && (
                                    <p
                                      className="font-mono-meta text-[11px]"
                                      style={{ color: "var(--text-muted)" }}
                                    >
                                      {winner.detail}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* During-Event Photos Gallery */}
                      {event.during_photos && event.during_photos.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-mono-meta text-xs font-semibold uppercase tracking-wider">
                              During-Event Dispatch (
                              {event.during_photos.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {event.during_photos.map((url, idx) => (
                              <div
                                key={idx}
                                className="group overflow-hidden border cursor-zoom-in"
                                style={{
                                  borderColor: "var(--border-hairline)",
                                  backgroundColor: "var(--bg-subtle)",
                                }}
                                onClick={() => setLightboxImage(url)}
                              >
                                <img
                                  src={url}
                                  alt={`${event.title} during event ${idx + 1}`}
                                  className="h-56 w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* After-Event Photos Gallery */}
                      {event.after_photos && event.after_photos.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-mono-meta text-xs font-semibold uppercase tracking-wider">
                              After-Event &amp; Closing Highlights (
                              {event.after_photos.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {event.after_photos.map((url, idx) => (
                              <div
                                key={idx}
                                className="group overflow-hidden border cursor-zoom-in"
                                style={{
                                  borderColor: "var(--border-hairline)",
                                  backgroundColor: "var(--bg-subtle)",
                                }}
                                onClick={() => setLightboxImage(url)}
                              >
                                <img
                                  src={url}
                                  alt={`${event.title} after event ${idx + 1}`}
                                  className="h-56 w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </>
        )}
      </div>

      {/* ===================================================================== */}
      {/* FLOATING INTERACTIVE SECTION JUMPER (Completed Threads Only)          */}
      {/* ===================================================================== */}
      {event.has_recap && (
        <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
          <div
            className="flex items-center gap-1 border p-1 shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-hairline)",
            }}
          >
            {(
              [
                { id: "part1", label: "01. Announcement" },
                { id: "part2", label: "02. Recap" },
              ] as const
            ).map((tab) => {
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => jumpToSection(tab.id)}
                  className="font-mono-meta relative px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer"
                  style={{
                    color: isActive ? "#FFFFFF" : "var(--text-muted)",
                  }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="thread-section-jumper-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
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
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close image preview"
              className="absolute right-4 top-4 border border-white/25 bg-black/60 p-2 text-white hover:bg-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxImage}
              alt="Full-screen dispatch media"
              className="max-h-[90vh] max-w-full border border-white/15 object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

