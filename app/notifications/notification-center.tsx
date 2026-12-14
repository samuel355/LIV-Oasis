"use client";

import { useEffect, useRef, useState } from "react";
import { formatDateTime } from "@/lib/date-format";
import LoadingState from "@/app/components/loading-state";

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  read_at: string | null;
  created_at: string;
};

export default function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const unread = items.filter((item) => !item.read_at).length;

  async function load() {
    try {
      const response = await fetch("/api/notifications");
      if (!response.ok) throw new Error("Unable to load notifications");
      setItems(
        ((await response.json()) as { notifications: Notification[] })
          .notifications,
      );
      setError("");
    } catch {
      setError("Notifications are unavailable right now.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      )
        setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  async function markRead(id?: string) {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(id ? { id } : {}),
    });
    if (!response.ok) {
      setError("Unable to update notification status.");
      return;
    }
    setItems((current) =>
      current.map((item) =>
        id && item.id !== id
          ? item
          : { ...item, read_at: new Date().toISOString() },
      ),
    );
  }

  return (
    <div className="notification-wrap" ref={containerRef}>
      <button
        type="button"
        className="icon-button notification"
        aria-expanded={open}
        aria-controls="notification-popover"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {unread > 0 && <i>{unread > 9 ? "9+" : unread}</i>}
      </button>
      {open && (
        <div
          id="notification-popover"
          className="notification-popover"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="notification-head">
            <div>
              <span className="eyebrow">Updates</span>
              <strong>Notifications</strong>
            </div>
            <div className="notification-head-actions">
              {unread > 0 && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => void markRead()}
                >
                  Mark all read
                </button>
              )}
              <a
                className="text-button"
                href="/notifications"
                onClick={() => setOpen(false)}
              >
                View all
              </a>
            </div>
          </div>
          {error ? (
            <div className="notification-empty">{error}</div>
          ) : loading ? (
            <div className="notification-empty">
              <LoadingState label="Loading notifications" compact />
            </div>
          ) : items.length === 0 ? (
            <div className="notification-empty">No notifications yet.</div>
          ) : (
            items.map((item) => (
              <button
                type="button"
                className={`notification-item ${item.read_at ? "" : "unread"}`}
                key={item.id}
                onClick={() => void markRead(item.id)}
              >
                <span className="notification-dot" />
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.body}</small>
                  <em>{formatDateTime(item.created_at)}</em>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
