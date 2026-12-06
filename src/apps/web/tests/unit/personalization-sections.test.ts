import { describe, expect, it } from "vitest";
import { visibleSections } from "../../screens/settings/sections";

describe("rubriques de Personnalisation selon les droits (P1)", () => {
  it("sans core.settings.manage : ni Assistant ni E-mails", () => {
    expect(visibleSections((p) => p === "core.settings.view")).toEqual(["icons", "text", "bars", "windows", "period"]);
  });
  it("avec core.settings.manage : les sept rubriques, dans l'ordre validé", () => {
    expect(visibleSections(() => true)).toEqual(["icons", "text", "bars", "windows", "period", "wizard", "email"]);
  });
});
