import type { Metadata } from "next";
import TakedownForm from "@/components/TakedownForm";
export const metadata: Metadata = { title: "Copyright and takedown requests", description: "How to report a mod that infringes your copyright and how we handle requests." };
export default function Page() {
  return (<div className="wrap py-12"><div className="prose-page mx-auto max-w-2xl space-y-4 text-soft">
    <h1 className="text-3xl text-ink">Copyright and takedown requests</h1>
    <p>ModPlatform lists mods made by their authors and, for many games, links to mods that are published elsewhere (Modrinth, GitHub, uMod, Steam Workshop) with the original author, license and source page shown. Authors keep all rights to their work.</p>
    <h2 className="text-xl text-ink">If your work is listed without permission</h2>
    <p>Use the form below. A notice that can be acted on says: which work is yours, which page on this site you are reporting (full address), how we can contact you, that you believe in good faith the use is not authorized, and that the information is accurate and you are the owner or act for the owner.</p>
    <p>We review requests by hand. When a notice is complete we remove or disable the listing quickly, usually within a few working days, and tell the uploader. An uploader can answer with a counter notice if they believe the removal was a mistake. Repeat infringers lose their account.</p>
    <p>For a quick report of a mod or comment (malware, spam, stolen work) you can also use the Report button on the mod page when logged in.</p>
    <p className="text-sm text-dim">Sending a knowingly false notice can have legal consequences. This page describes our process and is not legal advice.</p>
    <TakedownForm /></div></div>);
}
