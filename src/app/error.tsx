"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (<div className="wrap py-28 text-center"><p className="eyebrow">Something broke</p><h1 className="mt-2 text-3xl">That did not work</h1><p className="mx-auto mt-3 max-w-md text-muted">An unexpected error happened. Try again, and if it keeps happening let us know.</p><button className="btn mt-6" onClick={reset}>Try again</button></div>);
}
