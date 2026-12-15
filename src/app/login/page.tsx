import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Log in" };
export default async function Login({ searchParams }: { searchParams: { next?: string } }) {
  if (await getUser()) redirect("/");
  return (<div className="wrap py-14"><div className="mx-auto max-w-sm"><h1 className="text-3xl">Log in</h1><p className="mb-6 mt-2 text-muted">Welcome back.</p><AuthForm mode="login" next={searchParams.next || "/"} /><p className="mt-4 text-center text-sm text-muted"><Link className="text-accent2 underline" href="/forgot-password">Forgot your password?</Link></p><p className="mt-2 text-center text-sm text-muted">New here? <Link className="text-accent2 underline" href="/register">Create an account</Link></p></div></div>);
}
