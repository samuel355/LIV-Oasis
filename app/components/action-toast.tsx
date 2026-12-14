"use client";

export default function ActionToast({
  message,
  tone,
}: {
  message: string;
  tone: "success" | "error";
}) {
  return (
    <div
      className={`action-toast ${tone}`}
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <span className="action-toast-icon">{tone === "error" ? "!" : "✓"}</span>
      <span>{message}</span>
    </div>
  );
}
