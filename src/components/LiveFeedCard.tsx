"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, MapPin, Layers } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import {
  formatEditorialDateTime,
  formatRelativePulse,
  type FeedItem,
} from "@/lib/event-status";

interface LiveFeedCardProps {
  item: FeedItem;
  index: number;
  featured?: boolean;
}

export function LiveFeedCard({
  item,
  index,
  featured = false,
}: LiveFeedCardProps) {
  const { event, kind, status, href } = item;
  const isRecap = kind === "recap";

  const coverImage = isRecap
    ? event.after_photos[0] || event.during_photos[0] || event.poster_url
    : event.poster_url;

  const displayHeadline = isRecap
    ? event.recap_headline || event.title
    : event.title;

  const excerpt = isRecap
    ? event.recap_writeup || event.description
    : event.description;

  const pulseTimestamp = isRecap
    ? event.recap_published_at || event.updated_at
    : event.event_date;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.05, 0.25) }}
      className="news-card group relative transition-colors"
    >
      <Link
        href={href}
        className={`block ${
          featured
            ? "grid grid-cols-1 lg:grid-cols-12"
            : "grid grid-cols-1 sm:grid-cols-12"
        }`}
      >
        {/* Media Container */}
        <div
          className={`relative overflow-hidden border-b sm:border-b-0 sm:border-r ${
            featured ? "lg:col-span-6 lg:min-h-[340px]" : "sm:col-span-4 min-h-[200px]"
          }`}
          style={{
            borderColor: "var(--border-hairline)",
            backgroundColor: "var(--bg-subtle)",
          }}
        >
          {coverImage ? (
            <img
              src={coverImage}
              alt={displayHeadline}
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full min-h-[200px] items-center justify-center p-6">
              <span
                className="font-mono-meta text-xs uppercase tracking-widest"
                style={{ color: "var(--text-muted)" }}
              >
                {event.club?.short_code ?? "AVV"} · DISPATCH
              </span>
            </div>
          )}

          {/* Thread Type Corner Tag */}
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <span
              className="font-mono-meta inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider border"
              style={{
                backgroundColor: isRecap
                  ? "var(--accent-crimson)"
                  : "var(--bg-card)",
                borderColor: isRecap
                  ? "var(--accent-crimson)"
                  : "var(--border-hairline)",
                color: isRecap ? "#FFFFFF" : "var(--text-ink)",
              }}
            >
              <Layers className="h-3 w-3" />
              {isRecap ? "02 · Post-Event Recap" : "01 · Upcoming Event"}
            </span>
          </div>
        </div>

        {/* Editorial Body */}
        <div
          className={`flex flex-col justify-between p-5 sm:p-6 ${
            featured ? "lg:col-span-6 lg:p-8" : "sm:col-span-8"
          }`}
        >
          <div>
            {/* Top Metadata Row */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="font-mono-meta inline-flex items-center px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider border"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-hairline)",
                    color: "var(--text-ink)",
                  }}
                >
                  {event.club?.name ?? "Campus Society"}
                </span>
                <span
                  className="font-mono-meta inline-flex items-center px-2 py-0.5 text-[11px] uppercase tracking-wider border"
                  style={{
                    borderColor: "var(--border-hairline)",
                    color: "var(--text-muted)",
                  }}
                >
                  {event.category}
                </span>
              </div>

              <StatusPill status={status} compact={!featured} />
            </div>

            {/* Recap Sub-Context Label */}
            {isRecap && (
              <p
                className="font-mono-meta mb-1.5 text-[11px] uppercase tracking-wider"
                style={{ color: "var(--accent-amber)" }}
              >
                Thread Recap for: {event.title}
              </p>
            )}

            {/* Headline */}
            <h2
              className={`font-display font-bold tracking-tight transition-colors group-hover:underline decoration-1 underline-offset-4 ${
                featured
                  ? "text-2xl sm:text-3xl leading-[1.12]"
                  : "text-xl sm:text-2xl leading-[1.18]"
              }`}
            >
              {displayHeadline}
            </h2>

            {/* Excerpt */}
            <p
              className="mt-3 line-clamp-2 text-sm leading-relaxed"
              style={{ color: "var(--text-muted)" }}
            >
              {excerpt}
            </p>
          </div>

          {/* Bottom Monospace Details */}
          <div
            className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <div
              className="font-mono-meta flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {formatEditorialDateTime(event.event_date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {event.venue}
              </span>
            </div>

            <span
              className="font-mono-meta inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider"
              style={{ color: "var(--accent-crimson)" }}
            >
              {formatRelativePulse(pulseTimestamp)}
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

