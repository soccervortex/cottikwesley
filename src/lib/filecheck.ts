/** Rules for files uploaded as mod versions. */
export const MAX_FILE = 200 * 1024 * 1024;
export const MAX_CHUNK = 8 * 1024 * 1024;
const ZIP_LIKE = new Set(["zip", "jar", "mrpack", "mcpack", "mcaddon", "mcworld", "mctemplate", "ts4script"]);
/** Extensions mods are normally shipped as. Anything else (exe, bat, sh, msi, ...) is refused. */
export const ALLOWED_EXT = new Set([...ZIP_LIKE, "tmod", "oxide", "7z", "rar", "gz", "tgz", "dll", "asi", "pak", "vpk", "gma", "bsa", "ba2", "esp", "esm", "esl", "unitypackage", "package", "smod", "cs", "lua", "json", "txt", "yml", "yaml", "toml", "cfg", "ini", "patch", "nif", "dds", "wav", "ogg", "mp3", "png", "bnk", "bin", "mod"]);

/** Safe display/storage file name: no path parts, no control characters, no leading dots. */
export function cleanFileName(raw: string) {
  const base = raw.split(/[\\/]/).pop() || "";
  const n = base.normalize("NFKC").replace(/[^\w.\- ()+]/g, "_").replace(/\.{2,}/g, ".").replace(/^[.\s]+/, "").slice(0, 100);
  return n || "file.bin";
}
export const extOf = (n: string) => (n.includes(".") ? n.split(".").pop()!.toLowerCase() : "");

/** Returns an error message or null. Checks extension, size, magic bytes and zip entry names. */
export function checkFile(name: string, buf: Buffer): string | null {
  const ext = extOf(name);
  if (!ALLOWED_EXT.has(ext)) return `Files of type .${ext || "(none)"} are not allowed. Allowed: zip, jar, 7z, rar, dll, pak and other common mod formats.`;
  if (!buf.length) return "The file is empty.";
  if (buf.length > MAX_FILE) return "The file is over 200 MB.";
  if (ZIP_LIKE.has(ext)) {
    if (buf.readUInt32LE(0) !== 0x04034b50 && buf.readUInt32LE(0) !== 0x06054b50) return "This is not a valid ZIP archive.";
    const bad = zipEntryProblem(buf); if (bad) return bad;
  }
  if (ext === "7z" && buf.subarray(0, 6).toString("hex") !== "377abcaf271c") return "This is not a valid 7z archive.";
  if (ext === "rar" && buf.subarray(0, 4).toString("latin1") !== "Rar!") return "This is not a valid RAR archive.";
  if (ext !== "dll" && ext !== "asi" && ext !== "bin" && buf.subarray(0, 2).toString("latin1") === "MZ" && !ZIP_LIKE.has(ext)) return "Windows executables are only accepted as .dll or .asi files.";
  return null;
}
/** Walks the ZIP central directory and refuses entries that would escape the extraction folder (zip slip) or are executables at the root. */
function zipEntryProblem(buf: Buffer): string | null {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return "The ZIP archive is damaged (no central directory).";
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return "The ZIP archive is damaged.";
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const n = buf.subarray(p + 46, p + 46 + nl).toString("utf8").replace(/\\/g, "/");
    if (n.startsWith("/") || /^[A-Za-z]:/.test(n) || n.split("/").includes("..") || n.includes("\0")) return `The archive contains an unsafe path (${n.slice(0, 60)}).`;
    p += 46 + nl + xl + cl;
  }
  return null;
}
