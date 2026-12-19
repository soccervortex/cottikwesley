import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/DashboardForms";
import { ResendVerification } from "@/components/AccountForms";
import { PayoutCard } from "@/components/PayoutCard";
import { connectEnabled } from "@/lib/connect";
import { mailEnabled } from "@/lib/mail";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
export const metadata: Metadata = { title: "Settings", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Settings() {
  const u = await getUser(); if (!u) redirect("/login?next=/settings");
  const gh = ((await db().prepare("SELECT external_url FROM users WHERE id=?").get(u.id)) as { external_url: string | null } | undefined)?.external_url || "";
  const pp = ((await db().prepare("SELECT paypal_url FROM users WHERE id=?").get(u.id)) as { paypal_url: string } | undefined)?.paypal_url ?? "";
  return (<div className="wrap py-10"><div className="mx-auto max-w-xl"><h1 className="text-3xl">Settings</h1><p className="mb-6 mt-2 text-sm text-muted">Signed in as {u.username} ({u.email}). Plan: {u.plan}.</p>{u.email_verified ? null : <p role="status" className="mb-6 rounded-md border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">Your email is not confirmed yet. {mailEnabled() ? <ResendVerification /> : "Email sending is not set up on this server."}</p>}<SettingsForm bio={u.bio} github={gh} paypal={pp} /><div id="payouts"><PayoutCard enabled={connectEnabled()} /></div></div></div>);
}
