"use client";

import { useEffect, useState } from "react";
import { formatDate, formatDateTime } from "@/lib/date-format";

type Props = {
  value: string | Date | null | undefined;
  mode?: "date" | "dateTime";
};

export default function ClientDate({ value, mode = "dateTime" }: Props) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    setLabel(mode === "date" ? formatDate(value) : formatDateTime(value));
  }, [mode, value]);

  return <>{label || "\u00a0"}</>;
}
