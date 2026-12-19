import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy" };
export default function Page() {
  return (<div className="wrap py-12"><div className="mx-auto max-w-2xl space-y-4 text-soft">
    <h1 className="text-3xl text-ink">Privacy</h1><p className="text-sm text-dim">Draft for the launch. Have it reviewed before relying on it, and fill in the operator details.</p>
    <h2 className="text-xl text-ink">What we store</h2>
    <ul className="list-disc space-y-1 pl-5"><li>Account: username, email address, a salted hash of your password, optional bio, role and plan.</li><li>Content you create: uploads, versions, images, comments, ratings, follows, favorites and reports.</li><li>A session cookie (<code>mp_session</code>, httpOnly) that keeps you logged in (up to 365 days, renewed while you use the site). It is the only cookie. We use no advertising or tracking cookies.</li><li>Download counting: a one way hash of your IP address and the file, kept for one hour, to avoid counting repeat downloads. Rate limiting keeps IP addresses in memory only.</li><li>Server logs of the host may contain IP addresses and are kept by the host provider.</li></ul>
    <h2 className="text-xl text-ink">Why</h2><p>To run the site: log you in, show your mods, send the confirmation and password reset emails, prevent abuse and handle copyright requests. We do not sell your data.</p>
    <h2 className="text-xl text-ink">Who sees it</h2><p>Your username, bio and content are public. Your email is never shown. Processors: the hosting provider (StrataHost) and, when enabled, the email provider (Resend or an SMTP server), Stripe for payments and payouts, and ClamAV for scanning files (on the operator's own infrastructure).</p>
    <h2 className="text-xl text-ink">Your rights</h2><p>You can ask for a copy, correction or deletion of your data. Mod authors can delete their mods at any time. Contact us through the <Link className="text-accent2 underline" href="/dmca">contact form</Link>. If you are in the EU you can also complain to your data protection authority.</p>
    <h2 className="text-xl text-ink">Retention</h2><p>Account data is kept while the account exists. Password reset and confirmation links expire after one hour and 48 hours.</p></div></div>);
}
