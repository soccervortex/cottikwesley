import { json } from "@/lib/api";
import { listGames } from "@/lib/queries";
export const dynamic = "force-dynamic";
export const GET = async () => json({ games: await listGames() });
