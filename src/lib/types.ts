export type Mod = { id: string; slug: string; name: string; summary: string; description: string; category: string; game: string; author: string; downloads: number; version: string; sizeBytes: number; status: "pending" | "approved" | "rejected"; loader?: string; updated?: string };
export const CATEGORIES = ["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"] as const;
export type QueueItem = { id: string; slug: string; version: string; state: "queued" | "clean" | "infected"; scanResult?: string };
export type MobileJob = { id: string; slug: string; device: string; action: "install" | "remove"; state: "pending" | "done" };
