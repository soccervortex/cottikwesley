import type { Metadata } from "next";
import { VerifyBox } from "@/components/AccountForms";
export const metadata: Metadata = { title: "Confirm email", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { token?: string } }) {
  return (<div className="wrap py-14"><div className="mx-auto max-w-sm"><h1 className="text-3xl">Confirm your email</h1><div className="mt-6"><VerifyBox token={searchParams.token || ""} /></div></div></div>);
}
