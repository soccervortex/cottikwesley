export default function Loading() {
  return (<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel h-72" />)}</div>);
}
