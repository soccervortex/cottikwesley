import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";
const abs = (p: string) => SITE_URL + p;
const breadcrumb = (l: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: l.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p) })) });
const ldJson = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");
export const metadata: Metadata = { title: "PC companion: install queued mods automatically", description: "Save mods on your phone and let the free ModPlatform companion download and install them on your PC when it starts.", alternates: { canonical: "/companion" } };
export default function Companion() {
  const ld = [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "ModPlatform Companion", applicationCategory: "UtilitiesApplication", operatingSystem: "Windows, macOS, Linux", url: abs("/companion"), offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }, breadcrumb([["Home", "/"], ["PC companion", "/companion"]])];
  return (<div className="wrap max-w-3xl py-10"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
    <h1 className="text-3xl sm:text-4xl">ModPlatform companion for PC</h1>
    <p className="mt-3 text-soft">Found a mod on your phone? Tap <b>Send to my PC</b>. When your PC is on and the companion runs, the mod is downloaded, checked and placed in the right game folder. No copying, no forgetting.</p>
    <div className="mt-6 flex flex-wrap gap-3"><a className="btn-dl" href="/companion/download?platform=windows" download>Download for Windows (.exe)</a><a className="btn-ghost" href="/companion/download?platform=deb" download>Download for Linux (.deb)</a><a className="btn-ghost" href="/companion/download?platform=linux" download>Download for Linux (binary)</a><Link className="btn-ghost" href="/library">Open my queue and create a token</Link></div>
    <h2 className="h2 mb-3 mt-10">Set up in 4 steps</h2>
    <ol className="list-decimal space-y-3 pl-5 text-soft"><li>Open your <Link className="text-accent2 underline" href="/library">library page</Link>, create a desktop device and copy the token once.</li>
      <li>Download <code className="rounded bg-s3 px-1.5 py-0.5 text-sm">modplatform-companion.exe</code> and start it. Paste the token when asked.</li>
      <li>The companion automatically finds supported Steam and Minecraft installations. No game folders need to be entered.</li>
      <li>Send a mod to your PC from the library. The companion checks the queue every five minutes and installs verified files into the detected mod folder.</li></ol>
    <h2 className="h2 mb-3 mt-10">What it does and does not do</h2>
    <ul className="list-disc space-y-2 pl-5 text-muted"><li>Downloads only mods in <i>your</i> queue, verifies the SHA-256 checksum, then copies the file into the folder you configured for that game.</li><li>Never runs a downloaded file and never writes outside the configured folders.</li><li>Reports Installed or Failed back to your library page. Mods that only exist on an external site are marked failed so you can open them yourself.</li><li>The token can be revoked on the library page at any time.</li></ul>
    <p className="mt-8 text-sm text-dim">Minecraft and common Steam mod layouts are detected automatically. If a game cannot be located, the item is reported as failed and no unsafe path is used.</p></div>);
}
