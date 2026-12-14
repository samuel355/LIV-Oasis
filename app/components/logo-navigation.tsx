"use client";

import { useEffect } from "react";

export default function LogoNavigation({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    function navigate(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const brand = target.closest<HTMLElement>(".brand");
      if (!brand || brand.closest("a")) return;
      window.location.assign("/");
    }

    function navigateWithKeyboard(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      const brand = target.closest<HTMLElement>(".brand");
      if (
        !brand ||
        brand.closest("a") ||
        (event.key !== "Enter" && event.key !== " ")
      )
        return;
      event.preventDefault();
      window.location.assign("/");
    }

    const brands = Array.from(document.querySelectorAll<HTMLElement>(".brand"));
    brands.forEach((brand) => {
      brand.setAttribute("role", "link");
      brand.setAttribute("tabindex", "0");
      brand.setAttribute("aria-label", "Go to dashboard");
    });
    document.addEventListener("click", navigate);
    document.addEventListener("keydown", navigateWithKeyboard);
    return () => {
      document.removeEventListener("click", navigate);
      document.removeEventListener("keydown", navigateWithKeyboard);
    };
  }, []);

  return <>{children}</>;
}
