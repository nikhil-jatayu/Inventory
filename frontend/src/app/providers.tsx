"use client";

import { useEffect } from "react";
import { AuthProvider } from "@/lib/auth";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!window.matchMedia("(any-pointer: coarse)").matches) return;
    const viewport = window.visualViewport;
    let frame = 0;

    function keepFocusedFieldVisible() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(field instanceof HTMLElement) || !field.matches("input, textarea, [contenteditable=true]")) return;
        if (viewport && viewport.scale !== 1) return;

        const top = viewport?.offsetTop ?? 0;
        const bottom = top + (viewport?.height ?? window.innerHeight);
        const scrollArea = field.closest<HTMLElement>("[data-modal-scroll]");
        const bounds = scrollArea?.getBoundingClientRect();
        const visibleTop = Math.max(top, bounds?.top ?? top) + 12;
        const visibleBottom = Math.min(bottom, bounds?.bottom ?? bottom) - 12;
        const fieldBounds = field.getBoundingClientRect();
        if (visibleBottom <= visibleTop) return;
        const delta = fieldBounds.top < visibleTop
          ? fieldBounds.top - visibleTop
          : Math.max(0, fieldBounds.bottom - visibleBottom);
        // Scrolling by the visible gap also works when the layout viewport is taller
        // than the area left above the keyboard.
        if (delta) (scrollArea ?? window).scrollBy({ top: delta, behavior: "instant" });
      });
    }

    document.addEventListener("focusin", keepFocusedFieldVisible);
    window.addEventListener("resize", keepFocusedFieldVisible);
    viewport?.addEventListener("resize", keepFocusedFieldVisible);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", keepFocusedFieldVisible);
      window.removeEventListener("resize", keepFocusedFieldVisible);
      viewport?.removeEventListener("resize", keepFocusedFieldVisible);
    };
  }, []);

  return <AuthProvider>{children}</AuthProvider>;
}
