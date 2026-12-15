import Link from "next/link";
import { Check } from "@/components/Icons";
export const metadata = { title: "Premium | ModPlatform" };
const plans = [
  { n: "Free", p: "€0", per: "", f: ["Browse and download every mod", "Follow creators", "Standard download speed", "Ads on the site"], hl: false },
  { n: "Plus", p: "€4,99", per: "per month", f: ["No ads anywhere", "Priority download speeds", "Plus badge on your profile", "Unlimited followed creators"], hl: true },
  { n: "Plus Annual", p: "€49", per: "per year", f: ["Everything in Plus", "Two months free", "Early access to new features", "Support creators with a revenue share"], hl: false },
];
const faq = [["How does the revenue share work?", "Part of every Plus subscription is divided between creators, based on downloads by Plus members."], ["Can I cancel at any time?", "Yes. Your plan stays active until the end of the period you paid for."], ["Do I need Plus to download mods?", "No. Every mod stays free to download. Plus removes ads and adds speed."], ["Is there a refund?", "Annual plans can be refunded within 14 days of purchase."]];
const rows = [["Ad free", false, true], ["Priority downloads", false, true], ["Profile badge", false, true], ["Early access", false, true], ["All mods", true, true]];
export default function Premium() {
  return (<div className="wrap py-12"><div className="mx-auto max-w-2xl text-center"><p className="eyebrow">Premium</p><h1 className="mt-2 text-3xl sm:text-5xl">Quiet pages, faster downloads</h1><p className="mt-4 text-muted">Plus is how you support the people who make your mods, and get a cleaner site in return.</p></div>
    <div className="mt-10 grid gap-4 md:grid-cols-3">{plans.map((x) => <div key={x.n} className={`panel flex flex-col p-6 ${x.hl ? "!border-accent" : ""}`}>
      <div className="flex items-center justify-between"><h2 className="text-lg">{x.n}</h2>{x.hl && <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-xs text-accent2">Most popular</span>}</div>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-ink tnum">{x.p}<span className="ml-1.5 text-sm font-normal text-muted">{x.per}</span></p>
      <ul className="mt-5 flex-1 space-y-2.5 text-sm text-soft">{x.f.map((f) => <li key={f} className="flex gap-2.5"><span className="mt-0.5 text-dl"><Check c="h-4 w-4" /></span>{f}</li>)}</ul>
      {x.p === "€0" ? <Link href="/mods" className="btn-ghost mt-6">Start browsing</Link> : <span aria-disabled="true" className={`mt-6 cursor-not-allowed opacity-60 ${x.hl ? "btn" : "btn-ghost"}`}>Coming soon</span>}</div>)}</div>
    <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="cmp"><h2 id="cmp" className="h2 mb-4">Compare plans</h2><div className="panel overflow-hidden text-sm"><div className="grid grid-cols-[1fr_80px_80px] border-b border-line px-4 py-2.5 text-xs uppercase tracking-wider text-muted"><span>Feature</span><span className="text-center">Free</span><span className="text-center">Plus</span></div>
      {rows.map(([f, a, b]) => <div key={String(f)} className="grid grid-cols-[1fr_80px_80px] items-center border-b border-line px-4 py-3 last:border-0"><span className="text-ink">{f}</span>{[a, b].map((v, i) => <span key={i} className="flex justify-center">{v ? <span className="text-dl"><Check c="h-4 w-4" /></span> : <span className="text-dim">-</span>}</span>)}</div>)}</div></section>
    <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="faq"><h2 id="faq" className="h2 mb-4">Questions</h2><div className="divide-y divide-line rounded-lg border border-line">{faq.map(([q, a]) => <details key={q} className="group px-4 py-3.5"><summary className="flex cursor-pointer items-center justify-between gap-4 font-medium text-ink">{q}<span className="text-muted transition group-open:rotate-45">+</span></summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</div></section></div>);
}
