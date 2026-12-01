"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

const widths = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-5xl",
};

export function Modal({ open, onClose, title, description, children, footer, size = "md" }: ModalProps) {
  const titleId = useId();
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const element = overlay.current;
    if (!open || !viewport || !element) return;

    function resizeOverlay() {
      if (!viewport || !element) return;
      if (viewport.scale !== 1) {
        element.style.removeProperty("--modal-height");
        element.style.removeProperty("--modal-top");
        return;
      }
      element.style.setProperty("--modal-height", `${viewport.height}px`);
      element.style.setProperty("--modal-top", `${viewport.offsetTop}px`);
    }

    resizeOverlay();
    viewport.addEventListener("resize", resizeOverlay);
    viewport.addEventListener("scroll", resizeOverlay);
    return () => {
      viewport.removeEventListener("resize", resizeOverlay);
      viewport.removeEventListener("scroll", resizeOverlay);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div ref={overlay} className="fixed inset-x-0 top-[var(--modal-top,0px)] z-50 flex h-[var(--modal-height,100dvh)] items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "animate-rise-in relative flex max-h-full w-full min-w-0 flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl",
          widths[size],
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-5 sm:py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close dialog"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div data-modal-scroll className="min-h-0 overflow-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 [&>div]:flex-wrap">{footer}</div>}
      </div>
    </div>
  );
}
