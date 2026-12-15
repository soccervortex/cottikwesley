import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Create account" };
export default async function Register({ searchParams }: { searchParams: { next?: string } }) {
  if (await getUser()) redirect("/");
  return (<div className="wrap py-14"><div className="mx-auto max-w-sm"><h1 className="text-3xl">Create your account</h1><p className="mb-6 mt-2 text-muted">Follow mods, comment and publish your own.</p><AuthForm mode="register" next={searchParams.next || "/"} /><p className="mt-4 text-center text-sm text-muted">Already registered? <Link className="text-accent2 underline" href="/login">Log in</Link></p></div></div>);
}
