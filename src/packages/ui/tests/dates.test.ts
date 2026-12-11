import { describe, expect, it } from "vitest";
import { localizePattern } from "../src/lib/dates";

// Format des dates selon la langue (décision du 30/11/2026)
describe("localizePattern", () => {
  it("garde jour/mois/année en français", () => {
    expect(localizePattern("dd/MM/yyyy", "fr")).toBe("dd/MM/yyyy");
  });
  it("passe à mois/jour/année en anglais", () => {
    expect(localizePattern("dd/MM/yyyy", "en")).toBe("MM/dd/yyyy");
    expect(localizePattern("dd/MM", "en")).toBe("MM/dd");
  });
  it("ne touche pas aux autres motifs", () => {
    expect(localizePattern("MMM yyyy", "en")).toBe("MMM yyyy");
  });
});
