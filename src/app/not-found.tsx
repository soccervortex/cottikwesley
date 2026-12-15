import Link from "next/link";
export default function NotFound() {
  return (<div className="wrap py-28 text-center"><p className="eyebrow">404</p><h1 className="mt-2 text-3xl">We could not find that page</h1><p className="mx-auto mt-3 max-w-md text-muted">The mod or page may have been moved, renamed or removed.</p>
    <div className="mt-6 flex justify-center gap-3"><Link href="/mods" className="btn">Browse mods</Link><Link href="/" className="btn-ghost">Home</Link></div></div>);
}
