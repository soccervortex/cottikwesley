import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "ModPlatform", description: "Discover and share game mods" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className="dark"><body>
    <header className="border-b border-white/10 bg-black/30"><nav className="mx-auto flex max-w-6xl items-center gap-6 p-4">
      <Link href="/" className="text-xl font-bold text-accent">ModPlatform</Link>
      <Link href="/mods" className="hover:text-white">Browse</Link>
      <Link href="/upload" className="hover:text-white">Upload</Link>
    </nav></header>
    <main className="mx-auto max-w-6xl p-4">{children}</main></body></html>);
}
