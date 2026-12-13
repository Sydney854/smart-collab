import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lot 2, étape 0 : contrôle côté serveur des profils de démonstration (App Store simulé et choix par défaut).
 * Les cookies du navigateur sont simulés ; la base ne doit jamais être appelée.
 */

const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => {
    throw new Error("la base ne doit pas être appelée en démonstration");
  },
}));

async function load(env: { demo: boolean; supabase?: boolean }) {
  vi.resetModules();
  vi.stubEnv("SC_DEMO_SANS_CONNEXION", env.demo ? "1" : "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", env.supabase ? "https://exemple.supabase.co" : "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", env.supabase ? "cle-publique" : "");
  vi.stubEnv("VERCEL_ENV", "");
  vi.stubEnv("SC_ENVIRONMENT", "");
  return {
    store: await import("../../lib/apps/actions"),
    defaults: await import("../../lib/appearance-defaults/actions"),
    demo: await import("../../lib/apps/demo-store"),
  };
}

describe("profils de démonstration (serveur)", () => {
  beforeEach(() => {
    jar.clear();
    vi.unstubAllEnvs();
  });

  it("caissier : lecture, aperçu, installation, désinstallation et choix par défaut refusés", async () => {
    const { store, defaults } = await load({ demo: true });
    jar.set("sc-demo-profil", "caissier");
    expect(await store.loadStore()).toBeNull();
    expect(await store.previewInstall("sales")).toEqual([]);
    expect(await store.installApp("sales")).toEqual({ ok: false, error: "forbidden" });
    expect(await store.uninstallApp("pos", "Essai de démonstration")).toEqual({ ok: false, error: "forbidden" });
    expect((await defaults.saveCompanyDefault("layoutMode", "list")).ok).toBe(false);
    expect(jar.has("sc-demo-apps")).toBe(false);
  }, 30_000);

  it("administrateur : Finance refusée tant que Point de vente est installé, socle refusé, motif obligatoire", async () => {
    const { store, defaults } = await load({ demo: true });
    jar.set("sc-demo-profil", "admin");
    expect(await store.uninstallApp("finance", "Essai de démonstration")).toEqual({ ok: false, error: "dependents", detail: "pos" });
    expect(await store.uninstallApp("core", "Essai de démonstration")).toEqual({ ok: false, error: "core" });
    // La même demande de choix par défaut, refusée au caissier, est acceptée pour l'administrateur
    expect((await defaults.saveCompanyDefault("layoutMode", "list")).ok).toBe(true);
    expect(await store.uninstallApp("pos", "x")).toEqual({ ok: false, error: "reason" });
    expect(await store.uninstallApp("pos", "Essai de démonstration")).toEqual({ ok: true });
    const data = await store.loadStore();
    expect(data?.apps.find((a) => a.id === "pos")?.status).toBe("archived");
  });

  it("installation : dépendances ajoutées d'abord, identifiants inconnus ignorés dans les cookies", async () => {
    const { store, demo } = await load({ demo: true });
    jar.set("sc-demo-profil", "admin");
    jar.set("sc-demo-apps", "core.inconnue");
    jar.set("sc-demo-apps-archivees", "pirate");
    expect((await store.previewInstall("pos")).map((p) => p.id)).toEqual(["partners", "inventory", "finance", "pos"]);
    expect(await store.installApp("pos")).toEqual({ ok: true, added: ["partners", "inventory", "finance", "pos"] });
    expect(await demo.demoInstalled()).toEqual(["core", "partners", "inventory", "finance", "pos"]);
    expect((await store.loadStore())?.apps.some((a) => a.id === "pirate" || a.id === "inconnue")).toBe(false);
  });

  it("jamais actif avec Supabase configuré ou sans la demande de démonstration, même si le cookie est posé", async () => {
    jar.set("sc-demo-profil", "admin");
    for (const env of [{ demo: true, supabase: true }, { demo: false }]) {
      const { demo } = await load(env);
      expect(await demo.demoProfile()).toBeNull();
    }
  });
});
