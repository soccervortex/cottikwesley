import type { Metadata } from "next";
import { ResetForm } from "@/components/AccountForms";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { token?: string } }) {
  return (<div className="wrap py-14"><div className="mx-auto max-w-sm"><h1 className="text-3xl">Choose a new password</h1><div className="mt-6"><ResetForm token={searchParams.token || ""} /></div></div></div>);
}
