import crypto from "node:crypto";
import zlib from "node:zlib";

export type Finding = { severity: "info" | "low" | "medium" | "high"; code: string; message: string };
export type StaticResult = { sha256: string; fileType: string; findings: Finding[]; depHints: string[]; verdict: "clean" | "review" | "flagged" };

type ZEntry = { name: string; csize: number; usize: number; method: number; offset: number };
/** Reads the ZIP central directory. Returns null when it is damaged. */
export function zipEntries(buf: Buffer): ZEntry[] | null {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return null;
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const out: ZEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return null;
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    out.push({ name: buf.subarray(p + 46, p + 46 + nl).toString("utf8").replace(/\\/g, "/"), method: buf.readUInt16LE(p + 10), csize: buf.readUInt32LE(p + 20), usize: buf.readUInt32LE(p + 24), offset: buf.readUInt32LE(p + 42) });
    p += 46 + nl + xl + cl;
  }
  return out;
}
/** Extracts one entry (bounded). Returns null when unsupported or too large. */
export function zipRead(buf: Buffer, e: ZEntry, max = 4 * 1024 * 1024): Buffer | null {
  if (e.usize > max || e.offset + 30 > buf.length || buf.readUInt32LE(e.offset) !== 0x04034b50) return null;
  const start = e.offset + 30 + buf.readUInt16LE(e.offset + 26) + buf.readUInt16LE(e.offset + 28), raw = buf.subarray(start, start + e.csize);
  try { return e.method === 0 ? raw : e.method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: max }) : null; } catch { return null; }
}

const NATIVE = /\.(exe|dll|so|dylib|bat|cmd|ps1|sh|msi|scr|vbs|com)$/i;
const SUS_STRINGS: [RegExp, Finding][] = [
  [/discord(?:app)?\.com\/api\/webhooks/i, { severity: "high", code: "webhook", message: "Contains a Discord webhook URL (common in token stealers)." }],
  [/api\.telegram\.org\/bot/i, { severity: "high", code: "telegram-bot", message: "Contains a Telegram bot API URL (possible data exfiltration)." }],
  [/pastebin\.com\/raw|paste\.ee\/r\/|grabify|iplogger/i, { severity: "medium", code: "remote-paste", message: "References a paste or IP logging site." }],
  [/Runtime\.getRuntime|java\/lang\/ProcessBuilder/, { severity: "medium", code: "process-exec", message: "Can start external programs." }],
  [/java\/net\/URLClassLoader|defineClass/, { severity: "low", code: "dynamic-class-loading", message: "Loads code dynamically at runtime." }],
  [/powershell(?:\.exe)?\s+-(?:enc|w hidden|nop)/i, { severity: "high", code: "powershell", message: "Runs hidden or encoded PowerShell." }],
  [/DownloadFile|DownloadString|URLDownloadToFile/, { severity: "medium", code: "downloader", message: "Downloads files or code from the internet." }],
];
const PE_BAD = { injection: ["CreateRemoteThread", "WriteProcessMemory", "VirtualAllocEx"], keylog: ["SetWindowsHookExA", "SetWindowsHookExW", "GetAsyncKeyState"], dl: ["URLDownloadToFileA", "URLDownloadToFileW", "WinExec"], priv: ["AdjustTokenPrivileges"] };

/** Minimal PE parser: returns imported function and library names, or null when it is not a valid PE. */
export function peImports(b: Buffer): { libs: string[]; funcs: string[]; managed: boolean; x64: boolean } | null {
  if (b.length < 0x40 || b.readUInt16LE(0) !== 0x5a4d) return null;
  const pe = b.readUInt32LE(0x3c); if (pe + 24 > b.length || b.readUInt32LE(pe) !== 0x4550) return null;
  const nsec = b.readUInt16LE(pe + 6), optSize = b.readUInt16LE(pe + 20), opt = pe + 24, magic = b.readUInt16LE(opt), plus = magic === 0x20b;
  const dd = opt + (plus ? 112 : 96), importRva = dd + 8 <= b.length ? b.readUInt32LE(dd + 8) : 0, clrRva = dd + 14 * 8 + 4 <= b.length ? b.readUInt32LE(dd + 14 * 8) : 0;
  const secs: { va: number; vs: number; raw: number; rs: number }[] = [];
  for (let i = 0; i < nsec; i++) { const s = opt + optSize + i * 40; if (s + 40 > b.length) return null; secs.push({ vs: b.readUInt32LE(s + 8), va: b.readUInt32LE(s + 12), rs: b.readUInt32LE(s + 16), raw: b.readUInt32LE(s + 20) }); }
  const off = (rva: number) => { const s = secs.find((x) => rva >= x.va && rva < x.va + Math.max(x.vs, x.rs)); return s ? rva - s.va + s.raw : -1; };
  const cstr = (o: number) => { if (o < 0 || o >= b.length) return ""; let e = o; while (e < b.length && e - o < 256 && b[e] !== 0) e++; return b.toString("latin1", o, e); };
  const libs: string[] = [], funcs: string[] = [];
  if (importRva) {
    let d = off(importRva), guard = 0;
    while (d > 0 && d + 20 <= b.length && guard++ < 256) {
      const nameRva = b.readUInt32LE(d + 12); if (!nameRva) break;
      libs.push(cstr(off(nameRva)).toLowerCase());
      let t = off(b.readUInt32LE(d) || b.readUInt32LE(d + 16)), n = 0; const w = plus ? 8 : 4;
      while (t > 0 && t + w <= b.length && n++ < 4096) {
        const raw = plus ? b.readBigUInt64LE(t) : BigInt(b.readUInt32LE(t)); if (raw === 0n) break;
        const byOrdinal = ((raw >> (plus ? 63n : 31n)) & 1n) === 1n, hint = byOrdinal ? -1 : off(Number(raw & 0x7fffffffn));
        if (hint > 0) funcs.push(cstr(hint + 2));
        t += w;
      }
      d += 20;
    }
  }
  return { libs, funcs, managed: !!clrRva || libs.includes("mscoree.dll"), x64: b.readUInt16LE(pe + 4) === 0x8664 };
}

const hasSus = (text: string, out: Finding[]) => { for (const [re, f] of SUS_STRINGS) if (re.test(text) && !out.some((o) => o.code === f.code)) out.push(f); };
const ascii = (b: Buffer) => b.toString("latin1"), utf16 = (b: Buffer) => b.toString("utf16le");

/** Extension versus real content. */
export function detectType(buf: Buffer): string {
  const h = buf.subarray(0, 4);
  if (h.readUInt16LE(0) === 0x5a4d) return "pe";
  if (h.toString("latin1") === "\x7fELF") return "elf";
  if (h.toString("hex") === "504b0304" || h.toString("hex") === "504b0506") return "zip";
  if (buf.subarray(0, 6).toString("hex") === "377abcaf271c") return "7z";
  if (buf.subarray(0, 4).toString("latin1") === "Rar!") return "rar";
  if (["cafebabe", "feedface", "feedfacf", "cffaedfe"].includes(h.toString("hex"))) return h.toString("hex") === "cafebabe" ? "java-class" : "macho";
  if (buf.subarray(0, 2).toString("hex") === "1f8b") return "gzip";
  return "other";
}
const ZIPS = new Set(["zip", "jar", "mrpack", "mcpack", "mcaddon", "mcworld", "mctemplate", "ts4script"]);

/** Static checks: hash, real type vs extension, zip bomb, path traversal, native code, suspicious imports and strings, dependency hints. */
export function analyzeStatic(fileName: string, buf: Buffer): StaticResult {
  const ext = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "", type = detectType(buf), f: Finding[] = [], hints: string[] = [];
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  if ((ext === "dll" || ext === "asi") && type !== "pe") f.push({ severity: "high", code: "type-mismatch", message: `.${ext} file is not a Windows library (detected ${type}).` });
  else if (ZIPS.has(ext) && type !== "zip") f.push({ severity: "high", code: "type-mismatch", message: `.${ext} file is not a ZIP archive (detected ${type}).` });
  else if (!["dll", "asi", "bin", "exe"].includes(ext) && type === "pe") f.push({ severity: "high", code: "disguised-executable", message: `A Windows executable is disguised as .${ext}.` });
  else if (!["dll", "asi", "bin"].includes(ext) && (type === "elf" || type === "macho")) f.push({ severity: "high", code: "disguised-executable", message: `A native executable is disguised as .${ext}.` });
  if (type === "zip") {
    const es = zipEntries(buf);
    if (!es) f.push({ severity: "high", code: "zip-damaged", message: "Archive structure is damaged." });
    else {
      const total = es.reduce((a, e) => a + e.usize, 0), packed = es.reduce((a, e) => a + e.csize, 0) || 1;
      if (es.length > 20000) f.push({ severity: "high", code: "zip-bomb", message: `Archive has ${es.length} entries.` });
      if (total > 2 * 1024 ** 3 || (total > 100 * 1024 ** 2 && total / packed > 100)) f.push({ severity: "high", code: "zip-bomb", message: `Unpacks to ${(total / 1048576).toFixed(0)} MB (ratio ${(total / packed).toFixed(0)}x).` });
      for (const e of es) if (e.name.startsWith("/") || /^[A-Za-z]:/.test(e.name) || e.name.split("/").includes("..") || e.name.includes("\0")) { f.push({ severity: "high", code: "path-traversal", message: `Unsafe path in archive: ${e.name.slice(0, 60)}.` }); break; }
      const nat = es.filter((e) => NATIVE.test(e.name) && !/\.dll$/i.test(e.name));
      const dlls = es.filter((e) => /\.dll$/i.test(e.name));
      if (nat.length) f.push({ severity: ext === "jar" ? "medium" : "low", code: "native-files", message: `Contains executable or script files: ${nat.slice(0, 3).map((e) => e.name.split("/").pop()).join(", ")}.` });
      if (ext === "jar" && dlls.length) f.push({ severity: "medium", code: "native-in-jar", message: "A Java mod bundles native libraries." });
      let classes = 0;
      for (const e of es) {
        const n = e.name.toLowerCase();
        if (n === "fabric.mod.json" || n === "quilt.mod.json") { const d = zipRead(buf, e, 1 << 20)?.toString("utf8"); if (d) try { const j = JSON.parse(d), deps = j.depends || j.quilt_loader?.depends || {}; for (const k of Object.keys(deps)) if (!["minecraft", "java", "fabricloader", "quilt_loader"].includes(k)) hints.push(k.replace(/_/g, "-")); } catch { /* ignore */ } }
        else if (n === "meta-inf/mods.toml") { const d = zipRead(buf, e, 1 << 20)?.toString("utf8") || ""; for (const m of d.matchAll(/modId\s*=\s*"([^"]+)"/g)) if (!["minecraft", "forge", "neoforge", "java"].includes(m[1])) hints.push(m[1]); }
        else if (n === "manifest.json") { const d = zipRead(buf, e, 1 << 20)?.toString("utf8"); if (d) try { for (const dep of JSON.parse(d).dependencies || []) { const m = /^[^-]+-([^-]+)-\d/.exec(String(dep)); if (m) hints.push(m[1].toLowerCase()); } } catch { /* ignore */ } }
        else if ((n.endsWith(".class") || n.endsWith(".dll") || n.endsWith(".cs") || n.endsWith(".lua")) && classes++ < 300) { const d = zipRead(buf, e, 2 * 1024 * 1024); if (d) { hasSus(ascii(d), f); if (n.endsWith(".dll")) hasSus(utf16(d), f); } }
      }
    }
  } else if (type === "pe") {
    const pi = peImports(buf);
    if (!pi) f.push({ severity: "medium", code: "pe-unparsable", message: "Windows library could not be parsed." });
    else {
      const has = (l: string[]) => l.filter((x) => pi.funcs.includes(x));
      if (has(PE_BAD.injection).length >= 2) f.push({ severity: "high", code: "process-injection", message: `Imports ${has(PE_BAD.injection).join(", ")} (process injection).` });
      if (has(PE_BAD.dl).length) f.push({ severity: "high", code: "downloader-import", message: `Imports ${has(PE_BAD.dl).join(", ")} (downloads and runs files).` });
      if (has(PE_BAD.keylog).length >= 2) f.push({ severity: "medium", code: "keylogger-imports", message: "Imports keyboard hooking functions." });
      if (has(PE_BAD.priv).length) f.push({ severity: "low", code: "privileges", message: "Adjusts process privileges." });
      if (pi.libs.some((l) => /^(wininet|winhttp|ws2_32)\.dll$/.test(l))) f.push({ severity: "info", code: "network", message: "Uses native networking." });
      if (pi.managed) f.push({ severity: "info", code: "managed", message: ".NET assembly (BepInEx/Unity style)." }); else if (!["dll", "asi"].includes(ext)) f.push({ severity: "medium", code: "native-code", message: "Contains unexpected native code." }); else f.push({ severity: "info", code: "native-code", message: "Native (unmanaged) library." });
      hasSus(ascii(buf), f); hasSus(utf16(buf), f);
    }
  } else hasSus(ascii(buf.subarray(0, 8 * 1024 * 1024)), f);
  const verdict = f.some((x) => x.severity === "high") ? "flagged" : f.some((x) => x.severity === "medium") ? "review" : "clean";
  return { sha256, fileType: type, findings: f, depHints: [...new Set(hints)].slice(0, 20), verdict };
}
