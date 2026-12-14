"use client";

import { useEffect, useRef, useState } from "react";

export default function UserMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-menu-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar small">U</span>
        <span className="user-menu-name">{name}</span>
        <span className="user-menu-chevron">⌄</span>
      </button>
      {open && (
        <div className="user-menu-popover" role="menu">
          <a href="/account" role="menuitem">
            View profile
          </a>
          <form action="/api/auth/logout" method="post">
            <button type="submit" role="menuitem">
              Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
