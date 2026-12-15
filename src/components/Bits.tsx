import Link from "next/link";
import SafeImage from "./SafeImage";
import React from "react";
export function Empty({ title, text, href, cta }: { title: string; text: string; href?: string; cta?: string }) {
  return (<div className="panel p-10 text-center"><h3 className="text-lg">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted">{text}</p>{href ? <Link href={href} className="btn mt-5">{cta}</Link> : null}</div>);
}
export function Pager({ page, pages, params, base }: { page: number; pages: number; params: Record<string, string | undefined>; base: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => { const n = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v) n.set(k, v); if (p > 1) n.set("page", String(p)); const s = n.toString(); return s ? `${base}?${s}` : base; };
  return (<nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3 text-sm">{page > 1 ? <Link className="btn-ghost" href={href(page - 1)} rel="prev">Previous</Link> : null}<span className="text-muted tnum">Page {page} of {pages}</span>{page < pages ? <Link className="btn-ghost" href={href(page + 1)} rel="next">Next</Link> : null}</nav>);
}
/** Small markdown subset: ## headings, - lists, **bold**, `code`, paragraphs. No raw HTML is ever rendered. */
export function Prose({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/).map((p, i) => { const l = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(p); return l ? <a key={i} href={l[2]} target="_blank" rel="noopener noreferrer nofollow" className="text-accent2 underline">{l[1]}</a> : p; }).map((p, i) => typeof p !== "string" ? p : p.startsWith("**") ? <strong key={i} className="text-ink">{p.slice(2, -2)}</strong> : p.startsWith("`") ? <code key={i} className="rounded bg-s3 px-1 text-[13px]">{p.slice(1, -1)}</code> : p);
  const out: React.ReactNode[] = []; let list: string[] = [];
  const flush = () => { if (list.length) { out.push(<ul key={out.length} className="my-3 list-disc space-y-1 pl-5">{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; } };
  for (const line of text.split("\n")) {
    if (/^\s*[-*] /.test(line)) { list.push(line.replace(/^\s*[-*] /, "")); continue; }
    flush();
    if (/^#{1,3} /.test(line)) out.push(<h3 key={out.length} className="mb-1 mt-6 text-lg">{line.replace(/^#+ /, "")}</h3>);
    else if (line.trim()) out.push(<p key={out.length} className="my-2">{inline(line)}</p>);
  }
  flush();
  return <div className="leading-7 text-soft">{out}</div>;
}
/** Accessible bar chart. Values are plain numbers, labels are ISO days. */
export function Bars({ data, label }: { data: { day: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (<figure><svg viewBox={`0 0 ${data.length * 10} 100`} preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label={label}>
    {data.map((d, i) => { const h = Math.max(d.count ? 2 : 0.5, (d.count / max) * 96); return <rect key={d.day} x={i * 10 + 1} y={100 - h} width="8" height={h} rx="1" fill="#6d78e0" opacity={d.count ? 1 : 0.3}><title>{`${d.day}: ${d.count}`}</title></rect>; })}</svg>
    <figcaption className="mt-1 flex justify-between text-xs text-dim tnum"><span>{data[0]?.day}</span><span>peak {max.toLocaleString("en")} per day</span><span>{data[data.length - 1]?.day}</span></figcaption></figure>);
}
export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="panel p-4"><p className="text-xs uppercase tracking-[.08em] text-muted">{label}</p><p className="mt-1 text-2xl font-semibold text-ink tnum">{value}</p>{hint ? <p className="mt-0.5 text-xs text-dim">{hint}</p> : null}</div>;
}
export const Avatar = ({ name, hue, size = 40, src }: { name: string; hue: number; size?: number; src?: string | null }) => src ? <SafeImage src={src} fallbackName={name} hue={hue} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} /> : <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold text-white" style={{ width: size, height: size, background: `hsl(${hue} 45% 32%)`, fontSize: size / 2.4 }}>{name[0]?.toUpperCase()}</span>;
