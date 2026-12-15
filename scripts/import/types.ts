export type CVersion = { version: string; channel: string; gameVersions: string[]; loaders: string[]; changelog: string; externalUrl: string; fileName: string; size: number; downloads: number; created: string };
export type CMod = {
  origin: string; originId: string; gameSlug: string; name: string; summary: string; description: string; category: string; tags: string[];
  author: { name: string; url: string; avatar: string | null }; license: string; originUrl: string; sourceUrl: string; issuesUrl: string;
  icon: string | null; gallery: string[]; downloads: number; followers: number; created: string; updated: string; versions: CVersion[];
};
