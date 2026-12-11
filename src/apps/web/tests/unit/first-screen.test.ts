import { describe, expect, it } from "vitest";
import { lastScreenFor, pickFirstScreen } from "../../lib/first-screen";

const all = ["dashboard", "sales", "pos", "stock"];

describe("première fenêtre après la connexion (A2, 02/12/2026)", () => {
  it("ordre : personne, puis profil, puis dernier écran, puis Tableau de bord", () => {
    expect(pickFirstScreen({ person: "stock", roles: ["pos"] }, "sales", all)).toMatchObject({ key: "stock", skipped: null });
    expect(pickFirstScreen({ person: null, roles: ["pos"] }, "sales", all)).toMatchObject({ key: "pos", skipped: null });
    expect(pickFirstScreen({ person: null, roles: [] }, "sales", all)).toMatchObject({ key: "sales", skipped: null });
    expect(pickFirstScreen({ person: null, roles: [] }, null, all)).toEqual({ key: "dashboard", skipped: null, byDefault: true });
    expect(pickFirstScreen({ person: null, roles: ["pos"] }, null, all).byDefault).toBe(false);
  });

  it("un écran retiré ou interdit est sauté et signalé", () => {
    const noPos = ["dashboard", "sales"];
    expect(pickFirstScreen({ person: null, roles: ["pos"] }, null, noPos)).toMatchObject({ key: "dashboard", skipped: "pos" });
    expect(pickFirstScreen({ person: "stock", roles: ["pos", "sales"] }, null, noPos)).toMatchObject({ key: "sales", skipped: "stock" });
    // Le dernier écran indisponible n'est pas signalé
    expect(pickFirstScreen({ person: null, roles: [] }, "pos", noPos)).toMatchObject({ key: "dashboard", skipped: null });
  });

  it("le dernier écran n'est repris que pour la même personne et la même entreprise", () => {
    expect(lastScreenFor("u1:t1|stock", "u1:t1")).toBe("stock");
    expect(lastScreenFor("u1:t1|stock", "u2:t1")).toBeNull();
    expect(lastScreenFor(undefined, "u1:t1")).toBeNull();
    expect(lastScreenFor("stock", "u1:t1")).toBeNull();
  });
});
