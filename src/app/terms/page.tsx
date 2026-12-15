import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Terms of use" };
export default function Page() {
  return (<div className="wrap py-12"><div className="mx-auto max-w-2xl space-y-4 text-soft">
    <h1 className="text-3xl text-ink">Terms of use</h1><p className="text-sm text-dim">Draft for the launch. Have it reviewed by a lawyer before relying on it.</p>
    <h2 className="text-xl text-ink">1. The service</h2><p>ModPlatform is a place to find, share and download game mods. We host files that creators upload and we list mods published elsewhere with credit and a link to the original page. The operator can change or stop the service at any time.</p>
    <h2 className="text-xl text-ink">2. Accounts</h2><p>You need to be at least 16 years old, give a real email address and keep your password secret. You are responsible for what happens under your account. We can suspend accounts that break these terms.</p>
    <h2 className="text-xl text-ink">3. What you upload</h2><p>Only upload files you made or have permission to share, and state the right license. You keep your rights; you give us permission to host, show and distribute your upload on the platform. Do not upload malware, cheats that harm other players, illegal content, or other people's work without permission. Uploads are scanned and may be reviewed by moderators, and we can remove anything.</p>
    <h2 className="text-xl text-ink">4. Downloading mods</h2><p>Mods come from third parties and are provided as is, without warranty. Scanning lowers the risk but cannot remove it. Install mods at your own risk and keep backups. Game names and artwork belong to their owners; mods here are not endorsed by those owners.</p>
    <h2 className="text-xl text-ink">5. Copyright</h2><p>We respond to copyright notices as described on the <Link className="text-accent2 underline" href="/dmca">takedown page</Link>.</p>
    <h2 className="text-xl text-ink">6. Plus and payouts</h2><p>Paid plans and creator payouts are not active until announced on the Premium page. Their terms, including fees, minimum amounts and taxes, will be published before they start.</p>
    <h2 className="text-xl text-ink">7. Liability</h2><p>To the extent the law allows, the operator is not liable for damage from using the site or downloaded mods. Nothing here limits rights you have by law as a consumer.</p>
    <h2 className="text-xl text-ink">8. Contact</h2><p>Questions: use the <Link className="text-accent2 underline" href="/dmca">contact form</Link>.</p></div></div>);
}
