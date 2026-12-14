const plans = [
  { n: "Free", p: "€0", f: ["Browse and download all mods", "Ads on the site"], hl: false },
  { n: "Plus", p: "€4,99", f: ["Ad-free browsing", "Priority download speeds", "Plus badge on your profile"], hl: true },
  { n: "Plus Annual", p: "€49", f: ["Everything in Plus", "2 months free", "Early access to new features"], hl: false },
];
export default function Premium() {
  return (<section id="plus" className="space-y-6"><div className="text-center"><h2 className="font-display text-3xl font-extrabold text-white">Go ad-free with Plus</h2><p className="mt-2 text-muted">Support creators and enjoy a clean experience.</p></div>
    <div className="grid gap-4 md:grid-cols-3">{plans.map((x) => (<div key={x.n} className={`rounded-2xl border p-6 shadow-soft ${x.hl ? "border-accent bg-panel2 shadow-glow" : "border-line bg-panel"}`}>
      <h3 className="font-display text-lg font-bold text-white">{x.n}</h3>
      <p className="mt-2 font-display text-4xl font-extrabold text-white">{x.p}<span className="text-sm font-normal text-muted">{x.p === "€0" ? "" : x.n === "Plus" ? " /month" : " /year"}</span></p>
      <ul className="mt-4 space-y-2 text-sm text-slate-300">{x.f.map((f) => <li key={f}><span className="text-accent">✓</span> {f}</li>)}</ul>
      {x.p === "€0" ? <a href="/mods" className="btn-ghost mt-6 w-full">Start browsing</a> : <span aria-disabled="true" className={`mt-6 w-full opacity-80 ${x.hl ? "btn" : "btn-ghost"}`}>Coming soon</span>}</div>))}</div></section>);
}
