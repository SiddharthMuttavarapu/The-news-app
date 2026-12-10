import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function EventNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <div className="news-card p-8 sm:p-10">
        <p
          className="font-mono-meta mb-2 text-[11px] uppercase tracking-[0.14em]"
          style={{ color: "var(--accent-crimson)" }}
        >
          404 · Thread Not Found
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          This campus event thread is unavailable
        </h1>
        <p
          className="mt-2 text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          The dispatch may have been archived or removed by an editor.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="font-mono-meta inline-flex items-center gap-2 border px-4 py-2 text-xs uppercase tracking-wider"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Live Wire</span>
          </Link>
          <Link
            href="/explore"
            className="font-mono-meta inline-flex items-center px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
            style={{ backgroundColor: "var(--accent-crimson)" }}
          >
            Search Archive
          </Link>
        </div>
      </div>
    </div>
  );
}

