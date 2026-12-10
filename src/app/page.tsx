import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublicEvents } from "@/lib/data";
import { buildLiveFeed, formatMastheadDate } from "@/lib/event-status";
import { LiveFeedCard } from "@/components/LiveFeedCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const events = await getPublicEvents();
  const now = new Date();
  const feed = buildLiveFeed(events, now);

  const openCount = feed.filter(
    (item) => item.status === "OPEN" || item.status === "CLOSING TONIGHT"
  ).length;
  const recapCount = feed.filter((item) => item.kind === "recap").length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Sleek Campus Masthead (No filter dropdowns on homepage) */}
      <section
        className="mb-8 border-b pb-6"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        <div
          className="font-mono-meta mb-4 flex flex-wrap items-center justify-between gap-2 border-y py-2 text-[11px] uppercase tracking-[0.12em]"
          style={{
            borderColor: "var(--border-hairline)",
            color: "var(--text-muted)",
          }}
        >
          <span>{formatMastheadDate(now)}</span>
          <span
            className="font-semibold"
            style={{ color: "var(--accent-crimson)" }}
          >
            Amrita Chennai Campus Edition
          </span>
          <span>
            {feed.length} Active {feed.length === 1 ? "Pulse" : "Pulses"} ·{" "}
            {openCount} Open · {recapCount} Recaps
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
              Campus Wire &amp; Event Threads
            </h1>
            <p
              className="mt-2 max-w-2xl text-sm sm:text-base"
              style={{ color: "var(--text-muted)" }}
            >
              Chronological dispatches from student societies, labs, and campus
              councils at Vengal — each event tracked from announcement to
              post-event recap on one permanent thread.
            </p>
          </div>

          <Link
            href="/explore"
            className="font-mono-meta inline-flex shrink-0 items-center gap-2 border px-3.5 py-2 text-xs font-medium uppercase tracking-wider transition-colors hover:opacity-80"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-hairline)",
              color: "var(--text-ink)",
            }}
          >
            <span>Explore Full Archive</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Live Feed Stream */}
      {feed.length === 0 ? (
        <div className="news-card p-10 text-center">
          <p className="font-display text-lg font-semibold">
            No active campus pulses right now
          </p>
          <p
            className="mt-1 text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Check the archive for past dispatches and event recaps.
          </p>
          <Link
            href="/explore"
            className="font-mono-meta mt-4 inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs uppercase tracking-wider"
            style={{
              borderColor: "var(--border-hairline)",
              color: "var(--accent-crimson)",
            }}
          >
            Open Archive
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {feed.map((item, idx) => (
            <LiveFeedCard
              key={item.event.id}
              item={item}
              index={idx}
              featured={idx === 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}

