"use client";

import {
  MouseEvent as ReactMouseEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export type TableAction = {
  label: string;
  href?: string;
  onSelect?: () => void;
  danger?: boolean;
  icon?: ReactNode;
};

export default function TableActionMenu({
  actions,
  compact = false,
}: {
  actions: TableAction[];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    above: boolean;
  } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function toggle(event: ReactMouseEvent<HTMLButtonElement>) {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = actions.length * 38 + 12;
    const above =
      rect.bottom + menuHeight > window.innerHeight && rect.top > menuHeight;
    setPosition({
      top: above ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.right - 175, window.innerWidth - 183)),
      above,
    });
    setOpen(true);
  }

  return (
    <div className="action-menu" ref={ref}>
      <button
        type="button"
        className="action-menu-trigger"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="action-menu-dots" aria-hidden="true">
          •••
        </span>
        {!compact && <span>Actions</span>}
        {!compact && (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        )}
      </button>
      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="action-menu-popover action-menu-popover-fixed"
            role="menu"
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              top: position.top,
              left: position.left,
              transform: position.above ? "translateY(-100%)" : undefined,
            }}
          >
            {actions.map((action) =>
              action.href ? (
                <a
                  href={action.href}
                  role="menuitem"
                  className={action.danger ? "danger-text" : undefined}
                  key={action.label}
                  onClick={() => setOpen(false)}
                >
                  {action.icon}
                  {action.label}
                </a>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  className={action.danger ? "danger-text" : undefined}
                  key={action.label}
                  onClick={() => {
                    setOpen(false);
                    action.onSelect?.();
                  }}
                >
                  {action.icon}
                  {action.label}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
