import "./globals.css";
import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import { Logo, Menu } from "@/components/Icons";
import { GAME_LIST } from "@/lib/data";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
export const metadata: Metadata = { title: "ModPlatform", description: "Discover, share and install game mods" };
const nav = [["/games", "Games"], ["/mods", "Browse"], ["/premium", "Premium"]];
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className={`dark ${sans.variable}`}><body className="flex min-h-screen flex-col">
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md"><div className="wrap flex h-14 items-center gap-3 lg:gap-6">
      <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink"><Logo />ModPlatform</Link>
      <nav aria-label="Main" className="hidden items-center gap-1 md:flex">{nav.map(([h, l]) => <Link key={h} href={h} className="rounded-md px-3 py-1.5 text-sm text-soft hover:bg-s2 hover:text-ink">{l}</Link>)}</nav>
      <div className="mx-auto hidden max-w-md flex-1 sm:block"><SearchBox /></div>
      <div className="ml-auto flex items-center gap-2 sm:ml-0">
        <Link href="/creators/quillsmith" className="btn-ghost hidden lg:inline-flex">Log in</Link>
        <Link href="/upload" className="btn">Upload</Link>
        <details className="relative md:hidden"><summary className="btn-ghost !px-2.5 cursor-pointer" aria-label="Menu"><Menu /></summary>
          <div className="absolute right-0 top-12 w-56 rounded-lg border border-line2 bg-s2 p-2 shadow-2xl">{[...nav, ["/creators/quillsmith", "Log in"]].map(([h, l]) => <Link key={h} href={h} className="block rounded-md px-3 py-2.5 text-sm text-ink hover:bg-s3">{l}</Link>)}</div></details>
      </div></div>
      <div className="wrap pb-3 sm:hidden"><SearchBox /></div></header>
    <main className="flex-1">{children}</main>
    <footer className="mt-20 border-t border-line"><div className="wrap grid gap-10 py-12 text-sm text-muted sm:grid-cols-2 lg:grid-cols-4">
      <div><p className="flex items-center gap-2 font-semibold text-ink"><Logo />ModPlatform</p><p className="mt-3 max-w-xs">A home for game mods. Every file is scanned before it goes live.</p></div>
      <div className="space-y-2"><p className="font-medium text-ink">Games</p>{GAME_LIST.slice(0, 5).map((g) => <Link key={g.slug} className="block hover:text-ink" href={`/games/${g.slug}`}>{g.name}</Link>)}</div>
      <div className="space-y-2"><p className="font-medium text-ink">Platform</p><Link className="block hover:text-ink" href="/mods">Browse all mods</Link><Link className="block hover:text-ink" href="/upload">Upload a mod</Link><Link className="block hover:text-ink" href="/premium">Premium</Link></div>
      <div className="space-y-2"><p className="font-medium text-ink">Categories</p>{["Gameplay", "Graphics", "Audio", "Utility"].map((c) => <Link key={c} className="block hover:text-ink" href={`/mods?category=${c}`}>{c}</Link>)}</div>
    </div><div className="wrap border-t border-line py-5 text-xs text-dim">© 2026 ModPlatform. Images are generated artwork.</div></footer></body></html>);
}
