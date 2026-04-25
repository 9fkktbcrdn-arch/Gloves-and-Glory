"use client";

import { useEffect, useState } from "react";

export function InstallBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const seen = window.localStorage.getItem("gg-install-dismissed") === "1";
    setOpen(isIos && !standalone && !seen);
  }, []);

  if (!open) return null;
  return (
    <div
      style={{
        margin: "0 16px 12px",
        borderRadius: 16,
        border: "1px solid color-mix(in oklab, var(--green) 45%, var(--line))",
        background: "var(--green-soft)",
        padding: 12,
        display: "grid",
        gap: 8,
      }}
    >
      <div style={{ fontWeight: 900 }}>Add to Home Screen</div>
      <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.4 }}>
        For the best live notifications on iOS, install this app: Share → Add to Home Screen.
      </div>
      <button
        type="button"
        onClick={() => {
          window.localStorage.setItem("gg-install-dismissed", "1");
          setOpen(false);
        }}
        style={{
          borderRadius: 14,
          border: "1px solid var(--line)",
          background: "transparent",
          color: "var(--text)",
          fontWeight: 900,
          padding: "10px 10px",
        }}
      >
        Got it
      </button>
    </div>
  );
}
