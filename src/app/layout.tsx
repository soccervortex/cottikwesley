import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
export const metadata: Metadata = { title: "ModPlatform", description: "Discover and share game mods" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className={`dark ${sans.variable} ${display.variable}`}><body className="flex min-h-screen flex-col">
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-xl"><nav aria-label="Main" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
      <Link href="/" className="flex items-center gap-2 font-display text-xl font-extrabold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-ink">M</span><span className="hidden sm:inline">ModPlatform</span></Link>
      <form action="/mods" role="search" className="order-last basis-full md:order-none md:basis-0 md:flex-1"><label htmlFor="nav-q" className="sr-only">Search mods</label>
        <input id="nav-q" name="q" type="search" placeholder="Search thousands of mods…" className="input !rounded-full !py-3 !pl-5 !text-base" /></form>
      <div className="ml-auto flex items-center gap-2 md:ml-0">
        <Link href="/mods" className="hidden px-2 text-sm text-slate-300 hover:text-white sm:block">Browse</Link>
        <Link href="/#plus" className="btn-ghost">Log in</Link>
        <Link href="/upload" className="btn">Upload</Link></div>
    </nav></header>
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
    <footer className="mt-12 border-t border-line bg-panel/50"><div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-3">
      <div><p className="font-display text-lg font-bold text-white">ModPlatform</p><p className="mt-2">Discover, share and install game mods. Safe, scanned and fast.</p></div>
      <div className="space-y-2"><p className="font-semibold text-white">Explore</p><Link className="block hover:text-white" href="/mods">All mods</Link><Link className="block hover:text-white" href="/upload">Upload a mod</Link><Link className="block hover:text-white" href="/#plus">ModPlatform Plus</Link></div>
      <div className="space-y-2"><p className="font-semibold text-white">Categories</p><Link className="block hover:text-white" href="/mods?category=Gameplay">Gameplay</Link><Link className="block hover:text-white" href="/mods?category=Graphics">Graphics</Link><Link className="block hover:text-white" href="/mods?category=Audio">Audio</Link></div>
    </div><p className="border-t border-line py-4 text-center text-xs text-muted">© 2026 ModPlatform. All rights reserved.</p></footer></body></html>);
}
