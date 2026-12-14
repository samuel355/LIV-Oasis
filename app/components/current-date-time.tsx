"use client";

import { useEffect, useState } from "react";

export default function CurrentDateTime() {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const update = () =>
      setLabel(
        new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
          timeZone: "America/Edmonton",
        }).format(new Date()),
      );
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <span className="eyebrow">{label || "\u00a0"}</span>;
}
