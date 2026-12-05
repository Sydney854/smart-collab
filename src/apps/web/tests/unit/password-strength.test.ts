import { describe, expect, it } from "vitest";
import { passwordStrength } from "../../lib/password-strength";

describe("jauge de solidité du mot de passe (décision R2)", () => {
  it("vide ou court : très faible à faible", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("Ab1!")).toBeLessThanOrEqual(1);
  });
  it("mots courants et suites évidentes pénalisés", () => {
    expect(passwordStrength("motdepasse123")).toBeLessThanOrEqual(1);
    expect(passwordStrength("aaaaaaaaaaaa")).toBeLessThanOrEqual(1);
  });
  it("long et varié : bon à excellent", () => {
    expect(passwordStrength("Mangue-Rouge-Plateau")).toBeGreaterThanOrEqual(3);
    expect(passwordStrength("K7#vqL2!pZ9w")).toBe(3);
    expect(passwordStrength("K7#vqL2!pZ9w-Rt5")).toBe(4);
  });
});
