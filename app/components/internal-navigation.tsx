"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function InternalNavigation({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const target = event.target as HTMLElement;
      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download"))
        return;
      const href = link.getAttribute("href");
      if (
        !href ||
        !href.startsWith("/") ||
        href.startsWith("//") ||
        href.startsWith("/api/")
      )
        return;
      const url = new URL(href, window.location.origin);
      if (
        url.origin !== window.location.origin ||
        url.pathname + url.search + url.hash ===
          window.location.pathname +
            window.location.search +
            window.location.hash
      )
        return;
      event.preventDefault();
      router.push(`${url.pathname}${url.search}${url.hash}`);
    }

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [router]);

  return children;
}
