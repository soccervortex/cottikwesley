/** Accepts "github.com/owner/repo", "https://github.com/owner/repo(.git)(/tree/...)" or "owner/repo".
 *  Returns the canonical https URL, "" for empty input, or null when invalid. */
export function normalizeGithubUrl(input: string): string | null {
  let s = (input || "").trim();
  if (!s) return "";
  if (/^[\w.-]+\/[\w.-]+$/.test(s)) s = "https://github.com/" + s;
  else if (/^(www\.)?github\.com\//i.test(s)) s = "https://" + s;
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (!/^(www\.)?github\.com$/i.test(u.hostname)) return null;
  const [owner, repoRaw] = u.pathname.split("/").filter(Boolean);
  const repo = (repoRaw || "").replace(/\.git$/i, "");
  if (!owner || !repo || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo) || repo === "." || repo === "..") return null;
  return `https://github.com/${owner}/${repo}`;
}
/** Profile variant: also allows a bare user or org page (github.com/name). */
export function normalizeGithubProfile(input: string): string | null {
  const s = (input || "").trim();
  if (!s) return "";
  const m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/?$/i.exec(s);
  return m ? `https://github.com/${m[1]}` : normalizeGithubUrl(s);
}
