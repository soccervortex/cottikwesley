export const CATEGORIES = ["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"] as const;
export type Game = { slug: string; name: string; tagline: string; genre: string; hue: number; loaders: string[]; versions: string[]; icon: string | null; banner: string | null; credit: string; official_url: string };
export type ModRow = {
  id: number; slug: string; name: string; summary: string; category: string; game_slug: string; game: string; hue: number;
  author: string; author_id: number; premium: number; status: "pending" | "approved" | "rejected"; is_seed: number; icon_file: string | null;
  license: string; created_at: string; updated_at: string; reject_reason: string; downloads: number; recent: number;
  icon_url: string | null; gallery: string[]; tags: string[]; origin: string | null; origin_url: string; origin_author: string; origin_author_url: string; avatar_url: string | null; game_icon: string | null; game_banner: string | null;
  version: string | null; size: number | null; loaders: string[]; game_versions: string[]; followers: number; favorites: number; rating: number; rating_count: number;
};
export type VersionRow = { id: number; mod_id: number; version: string; channel: string; game_versions: string[]; loaders: string[]; changelog: string; file_path: string | null; external_url: string | null; file_name: string; size: number; sha256: string; downloads: number; scan: string; created_at: string; mirror_path: string | null; mirror_sha256: string; mirror_size: number; mirror_expires_at: number; scan_status?: string };
