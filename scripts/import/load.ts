/** Loads data/catalog.json and data/catalog/*.json into the database (also happens automatically at server start). */
import { db, catalogReady } from "../../src/lib/db";
import { loadCatalog } from "../../src/lib/catalog";
(async () => { await catalogReady(); console.log(await loadCatalog(db(), true)); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
