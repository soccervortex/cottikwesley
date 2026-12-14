/** Tiny PostgREST client for Supabase (server only). */
export function supabaseConfigured() { return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY); }
export async function sb<T = unknown>(table: string, query = "", init: RequestInit = {}): Promise<T> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}${query}`, { ...init, headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`supabase ${table}: ${r.status}`);
  return r.json();
}
export const getUsers = () => sb("users");
export const getMods = () => sb("mods", "?status=eq.approved");
export const getVersions = (modId: string) => sb("mod_versions", `?mod_id=eq.${modId}`);
export const getEarnings = (creatorId: string) => sb("earnings", `?creator_id=eq.${creatorId}`);
export const getSubscribers = () => sb("subscriptions", "?status=eq.active");
