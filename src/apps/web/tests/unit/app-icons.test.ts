import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ICONS } from "../../lib/modules";

/** Chaque application du registre (migrations) a son icône validée : aucune tuile ne tombe sur l'icône neutre. */
describe("icônes des applications du catalogue", () => {
  it("chaque application déclarée en base a une icône", () => {
    const dir = join(__dirname, "../../../../supabase/migrations");
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    const ids = [...new Set([...sql.matchAll(/^\s*\('([a-z_]+)',\s*'\d+\.\d+\.\d+'/gm)].map((m) => m[1]))];
    expect(ids.length).toBeGreaterThanOrEqual(12);
    for (const id of ids) expect(APP_ICONS, id).toHaveProperty(id);
  });
});
