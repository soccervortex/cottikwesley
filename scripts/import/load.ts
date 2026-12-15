/** Loads data/catalog.json into the database (also happens automatically on first start). */
import { db } from "../../src/lib/db";
import { loadCatalog } from "../../src/lib/catalog";
console.log(loadCatalog(db(), true));
