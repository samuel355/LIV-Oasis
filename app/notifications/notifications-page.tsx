"use client";

import { useEffect, useState } from "react";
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

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const unread = items.filter((item) => !item.read_at).length;

  return (
    <section className="content">
      <header className="topbar">
        <div className="topbar-copy">
          <span className="eyebrow">Updates</span>
          <h1>Notifications</h1>
          <p>Stay informed about activity requiring your attention.</p>
        </div>
      </header>
      <div className="page-body">
        <div className="heading-row">
          <div>
            <span className="eyebrow">Live feed</span>
            <h2>
              {unread} unread notification{unread === 1 ? "" : "s"}
            </h2>
          </div>
          {unread > 0 && (
            <button
              className="secondary-button"
              type="button"
              onClick={() => void markRead()}
            >
              Mark all read
            </button>
          )}
        </div>
        <div className="panel notifications-page-list">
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
      </div>
    </section>
  );
}
