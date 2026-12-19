import { SITE_URL } from "@/lib/site";
import "./globals.css";
import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import SearchBox from "@/components/SearchBox";
import UserMenu from "@/components/UserMenu";
import MobileNav from "@/components/MobileNav";
import { Logo } from "@/components/Icons";
import { getUser, isStaff } from "@/lib/auth";
import { listGames } from "@/lib/queries";
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const site = SITE_URL;
export const viewport: Viewport = { themeColor: "#08090b", width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "dark" };
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "ModPlatform: discover and share game mods", template: "%s | ModPlatform" },
  description: "Fast, scanned and creator friendly game mods. Browse by game, loader and version.",
  applicationName: "ModPlatform",
  appleWebApp: { capable: true, title: "ModPlatform", statusBarStyle: "default" },
  keywords: ["game mods", "Minecraft mods", "mod platform", "download mods", "mod manager"],
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-icon.png" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { type: "website", url: "/", siteName: "ModPlatform", title: "ModPlatform: discover and share game mods", description: "Fast, scanned and creator friendly game mods.", locale: "en_US", images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "ModPlatform" }] },
  twitter: { card: "summary_large_image", title: "ModPlatform: discover and share game mods", description: "Fast, scanned and creator friendly game mods." },
};
const nav = [["/games", "Games"], ["/mods", "Browse"], ["/creators", "Creators"], ["/bounties", "Bounties"], ["/premium", "Plus"]];
export const dynamic = "force-dynamic";
export default async function Root({ children }: { children: React.ReactNode }) {
  const [user, games] = await Promise.all([getUser(), listGames()]);
  return (<html lang="en" className={sans.variable}><body className="flex min-h-screen flex-col">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([{ "@context": "https://schema.org", "@type": "Organization", name: "ModPlatform", url: site, logo: site + "/icons/icon-512.png" }, { "@context": "https://schema.org", "@type": "WebSite", name: "ModPlatform", url: site, potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: site + "/mods?q={search_term_string}" }, "query-input": "required name=search_term_string" } }]).replace(/</g, "\\u003c") }} />
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
    <header className="pwa-header sticky top-0 z-40 border-b border-line bg-bg"><div className="wrap flex h-14 items-center gap-3 lg:gap-6">
      <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink"><Logo />ModPlatform</Link>
      <nav aria-label="Main" className="hidden items-center gap-1 md:flex">{nav.map(([h, l]) => <Link key={h} href={h} className="rounded-md px-3 py-1.5 text-sm text-soft hover:bg-s2 hover:text-ink">{l}</Link>)}</nav>
      <div className="mx-auto hidden max-w-md flex-1 sm:block"><SearchBox /></div>
      <div className="ml-auto flex items-center gap-2 sm:ml-0">
        {user ? <UserMenu username={user.username} staff={isStaff(user)} /> : <><Link href="/login" className="btn-ghost hidden sm:inline-flex">Log in</Link><Link href="/register" className="btn-ghost hidden lg:inline-flex">Sign up</Link></>}
        <Link href="/upload" className="btn">Upload</Link>
        <MobileNav links={[...nav, ...(user ? [["/library", "My library"]] : [["/login", "Log in"], ["/register", "Sign up"]])] as [string, string][]} />
      </div></div>
      <div className="wrap pb-3 sm:hidden"><SearchBox /></div></header>
    <main id="main" className="flex-1">{children}</main>
    <footer className="mt-20 border-t border-line"><div className="wrap grid gap-10 py-12 text-sm text-muted sm:grid-cols-2 lg:grid-cols-4">
      <div><p className="flex items-center gap-2 font-semibold text-ink"><Logo />ModPlatform</p><p className="mt-3 max-w-xs">A home for game mods. Uploaded files are checked before they go live, and creators keep 70% or more of what Plus earns.</p></div>
      <div className="space-y-2"><p className="font-medium text-ink">Games</p>{games.slice(0, 5).map((g) => <Link key={g.slug} className="block hover:text-ink" href={`/games/${g.slug}`}>{g.name}</Link>)}</div>
      <div className="space-y-2"><p className="font-medium text-ink">Platform</p><Link className="block hover:text-ink" href="/mods">Browse all mods</Link><Link className="block hover:text-ink" href="/upload">Upload a mod</Link><Link className="block hover:text-ink" href="/creators">Creators</Link><Link className="block hover:text-ink" href="/premium">Premium and payouts</Link><Link className="block hover:text-ink" href="/companion">PC companion</Link><a className="block hover:text-ink" href="https://github.com/soccervortex/modplatform" target="_blank" rel="noreferrer">Source on GitHub</a><Link className="block hover:text-ink" href="/terms">Terms</Link><Link className="block hover:text-ink" href="/privacy">Privacy</Link><Link className="block hover:text-ink" href="/dmca">Copyright and takedowns</Link></div>
      <div className="space-y-2"><p className="font-medium text-ink">Categories</p>{["Gameplay", "Graphics", "Audio", "Utility"].map((c) => <Link key={c} className="block hover:text-ink" href={`/mods?category=${c}`}>{c}</Link>)}<Link className="block hover:text-ink" href="/sitemap.xml">Sitemap</Link></div>
    </div><div className="wrap border-t border-line py-5 text-xs text-dim">© 2026 ModPlatform. Mods, descriptions and images belong to their original authors and link back to the source page. Game names and artwork are trademarks of their owners.</div></footer></body></html>);
}
