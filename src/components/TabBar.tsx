"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/live", label: "Live", icon: LiveIcon },
  { href: "/history", label: "History", icon: HistoryIcon },
  { href: "/trends", label: "Trends", icon: TrendsIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        paddingBottom: "env(safe-area-inset-bottom)",
        background: "color-mix(in oklab, var(--bg) 88%, transparent)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        borderTop: "1px solid var(--line)",
        boxShadow: "0 -10px 30px rgba(0,0,0,0.25)",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 8,
          padding: "10px 12px calc(10px + env(safe-area-inset-bottom))",
          maxWidth: 720,
          margin: "0 auto",
        }}
      >
        {tabs.map((t) => {
          const active = pathname === t.href || (t.href === "/live" && pathname === "/");
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
                padding: "8px 6px",
                borderRadius: 14,
                background: active ? "color-mix(in oklab, var(--green) 12%, transparent)" : "transparent",
                color: active ? "var(--green)" : "var(--muted)",
                fontWeight: 600,
                fontSize: 11,
                letterSpacing: 0.2,
              }}
            >
              <Icon active={active} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function LiveIcon({ active }: { active: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M8 5v14l11-7-11-7Z"
        stroke="currentColor"
        strokeWidth="2"
        fill={active ? "currentColor" : "none"}
        opacity={active ? 0.95 : 1}
      />
    </svg>
  );
}

function HistoryIcon({ active }: { active: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 4h10a2 2 0 0 1 2 2v14l-7-3-7 3V6a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        fill={active ? "color-mix(in oklab, currentColor 18%, transparent)" : "none"}
      />
    </svg>
  );
}

function TrendsIcon({ active }: { active: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 18V6M9 18v-5M14 18V9M19 18v-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {active ? <circle cx="4" cy="6" r="1.6" fill="currentColor" /> : null}
    </svg>
  );
}

function SettingsIcon({ active }: { active: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Zm8 3.2-.9-.4a7.7 7.7 0 0 0-.4-1l.5-.8a1 1 0 0 0-.1-1.2l-1-1a1 1 0 0 0-1.2-.1l-.8.5a7.7 7.7 0 0 0-1-.4L14.8 4a1 1 0 0 0-1-.8h-1.6a1 1 0 0 0-1 .8l-.3.9c-.3.1-.7.2-1 .4l-.8-.5a1 1 0 0 0-1.2.1l-1 1a1 1 0 0 0-.1 1.2l.5.8c-.2.3-.3.7-.4 1L4 12.2a1 1 0 0 0-.8 1v1.6a1 1 0 0 0 .8 1l.9.3c.1.4.2.7.4 1l-.5.8a1 1 0 0 0 .1 1.2l1 1a1 1 0 0 0 1.2.1l.8-.5c.3.2.7.3 1 .4l.3.9a1 1 0 0 0 1 .8h1.6a1 1 0 0 0 1-.8l.3-.9c.4-.1.7-.2 1-.4l.8.5a1 1 0 0 0 1.2-.1l1-1a1 1 0 0 0 .1-1.2l-.5-.8c.2-.3.3-.6.4-1l.9-.3a1 1 0 0 0 .8-1v-1.6a1 1 0 0 0-.8-1Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill={active ? "color-mix(in oklab, currentColor 18%, transparent)" : "none"}
      />
    </svg>
  );
}
