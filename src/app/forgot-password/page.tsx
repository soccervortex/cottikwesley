import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/AccountForms";
export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };
export default function Page() {
  return (<div className="wrap py-14"><div className="mx-auto max-w-sm"><h1 className="text-3xl">Forgot your password?</h1><p className="mb-6 mt-2 text-muted">Enter your email and we send you a link to choose a new one.</p><ForgotForm /><p className="mt-4 text-center text-sm text-muted"><Link className="text-accent2 underline" href="/login">Back to log in</Link></p></div></div>);
}
