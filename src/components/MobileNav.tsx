"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu } from "./Icons";
import { useDismiss } from "./Dismiss";

/** Hamburger menu for small screens. Starts closed; closes on route change, outside tap, Escape and link click.
 *  The panel is full width, directly under the sticky header (which is its positioning parent). */
export default function MobileNav({ links }: { links: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  return (<div ref={root} className="md:hidden">
    <button type="button" className="btn-ghost !px-2.5" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}><Menu /></button>
    {open ? <nav id="mobile-menu" aria-label="Menu" className="absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain border-b border-line bg-bg p-3 shadow-2xl">
      <ul className="wrap !px-0 grid gap-1">{links.map(([h, l]) => <li key={h}><Link href={h} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 text-base text-ink hover:bg-s2">{l}</Link></li>)}</ul></nav> : null}</div>);
}
