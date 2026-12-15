export async function call(url: string, method = "POST", data?: unknown): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const r = await fetch(url, { method, headers: data !== undefined ? { "Content-Type": "application/json" } : undefined, body: data !== undefined ? JSON.stringify(data) : undefined });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
  } catch { return { ok: false, status: 0, data: { error: "Network error. Check your connection." } }; }
}
