"use client";
import { useEffect, useRef, type RefObject } from "react";
import { usePathname } from "next/navigation";

/** Closes a popup on route change, outside press and Escape. Returns a ref for the popup root (trigger and panel together). */
export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void): RefObject<T> {
  const root = useRef<T>(null), path = usePathname(), first = useRef(true), closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => { if (first.current) { first.current = false; return; } closeRef.current(); }, [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (root.current && !root.current.contains(e.target as Node)) closeRef.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return root;
}
