import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/DashboardForms";
import { getUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Settings", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function Settings() {
  const u = getUser(); if (!u) redirect("/login?next=/settings");
  return (<div className="wrap py-10"><div className="mx-auto max-w-xl"><h1 className="text-3xl">Settings</h1><p className="mb-6 mt-2 text-sm text-muted">Signed in as {u.username} ({u.email}). Plan: {u.plan}.</p><SettingsForm bio={u.bio} /></div></div>);
}
