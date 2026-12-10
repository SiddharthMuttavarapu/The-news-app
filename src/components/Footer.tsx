import Link from "next/link";

export function Footer() {
  return (
    <footer
      className="mt-20 border-t"
      style={{
        borderColor: "var(--border-hairline)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-display text-sm font-semibold tracking-tight">
            Amrita Vishwa Vidyapeetham · Chennai Campus Newsroom
          </p>
          <p
            className="font-mono-meta text-[11px] uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            337/1A, Vengal Village · Thiruvallur District · Tamil Nadu 601103
          </p>
        </div>

        <div
          className="font-mono-meta flex items-center gap-5 text-[11px] uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          <Link href="/" className="hover:underline">
            Live Feed
          </Link>
          <Link href="/explore" className="hover:underline">
            Archive
          </Link>
          <Link href="/admin/login" className="hover:underline">
            Editorial Desk
          </Link>
        </div>
      </div>
    </footer>
  );
}

