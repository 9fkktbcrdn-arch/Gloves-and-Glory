"use client";

import { useEffect, useRef, useState } from "react";

export function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    const id = requestAnimationFrame(() => setDisplay(value));
    return () => cancelAnimationFrame(id);
  }, [value]);

  return (
    <span
      key={display}
      style={{
        display: "inline-block",
        transition: "transform 160ms ease, opacity 160ms ease",
        transform: "translateZ(0)",
      }}
    >
      {display}
    </span>
  );
}
