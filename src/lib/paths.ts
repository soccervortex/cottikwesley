import path from "node:path";
/** Uploaded files and icons live under DATA_DIR (optional, default ./.data). */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), ".data"));
