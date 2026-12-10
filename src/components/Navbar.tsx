"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun, Search, Radio } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, mounted } = useTheme();

  const isHome = pathname === "/";
  const isExplore = pathname.startsWith("/explore");
  const isAdmin = pathname.startsWith("/admin");

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        backgroundColor:
          theme === "dark"
            ? "rgba(18, 18, 18, 0.9)"
            : "rgba(250, 249, 246, 0.92)",
        borderColor: "var(--border-hairline)",
      }}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Brand Identity */}
        <Link
          href="/"
          className="group flex items-center gap-3 focus:outline-none"
        >
          <span
            className="flex h-7 w-7 items-center justify-center border font-display text-xs font-bold tracking-tight transition-colors"
            style={{
              backgroundColor: "var(--accent-crimson)",
              borderColor: "var(--accent-crimson)",
              color: "#FFFFFF",
            }}
          >
            AV
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-display text-sm font-bold tracking-tight sm:text-base">
              AMRITA DISPATCH
            </span>
            <span
              className="font-mono-meta text-[10px] uppercase tracking-[0.14em]"
              style={{ color: "var(--text-muted)" }}
            >
              Chennai Campus · Vengal
            </span>
          </div>
        </Link>

        {/* Navigation Links & Theme Toggle */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="font-mono-meta inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs uppercase tracking-wider transition-colors border"
            style={{
              backgroundColor: isHome ? "var(--bg-card)" : "transparent",
              borderColor: isHome ? "var(--border-hairline)" : "transparent",
              color: isHome ? "var(--text-ink)" : "var(--text-muted)",
            }}
          >
            <Radio
              className="h-3.5 w-3.5"
              style={{
                color: isHome ? "var(--accent-crimson)" : "currentColor",
              }}
            />
            <span>Feed</span>
          </Link>

          <Link
            href="/explore"
            className="font-mono-meta inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs uppercase tracking-wider transition-colors border"
            style={{
              backgroundColor: isExplore ? "var(--bg-card)" : "transparent",
              borderColor: isExplore ? "var(--border-hairline)" : "transparent",
              color: isExplore ? "var(--text-ink)" : "var(--text-muted)",
            }}
          >
            <Search className="h-3.5 w-3.5" />
            <span>Explore</span>
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className="font-mono-meta inline-flex items-center px-2.5 py-1.5 text-xs uppercase tracking-wider border"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--accent-crimson)",
                color: "var(--accent-crimson)",
              }}
            >
              Desk
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="ml-1 inline-flex h-8 w-8 items-center justify-center border transition-colors hover:opacity-80 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-hairline)",
              color: "var(--text-ink)",
            }}
          >
            {mounted ? (
              theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}

