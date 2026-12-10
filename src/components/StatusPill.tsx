import type { EventStatus } from "@/types/database";

interface StatusPillProps {
  status: EventStatus;
  compact?: boolean;
}

export function StatusPill({ status, compact = false }: StatusPillProps) {
  const styles: Record<
    EventStatus,
    { bg: string; text: string; border: string; dot: string }
  > = {
    OPEN: {
      bg: "var(--status-open-bg)",
      text: "var(--status-open-text)",
      border: "var(--status-open-border)",
      dot: "var(--status-open-text)",
    },
    "CLOSING TONIGHT": {
      bg: "var(--status-tonight-bg)",
      text: "var(--status-tonight-text)",
      border: "var(--status-tonight-border)",
      dot: "var(--status-tonight-text)",
    },
    "REGISTRATIONS CLOSED": {
      bg: "var(--status-closed-bg)",
      text: "var(--status-closed-text)",
      border: "var(--status-closed-border)",
      dot: "var(--status-closed-text)",
    },
    COMPLETED: {
      bg: "var(--status-completed-bg)",
      text: "var(--status-completed-text)",
      border: "var(--status-completed-border)",
      dot: "var(--accent-crimson)",
    },
  };

  const s = styles[status];

  return (
    <span
      className={`font-mono-meta inline-flex items-center gap-1.5 uppercase tracking-wider font-medium border ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      }`}
      style={{
        backgroundColor: s.bg,
        color: s.text,
        borderColor: s.border,
      }}
    >
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${
          status === "CLOSING TONIGHT" || status === "OPEN"
            ? "animate-pulse"
            : ""
        }`}
        style={{ backgroundColor: s.dot }}
      />
      {status}
    </span>
  );
}

