import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { sendEmail } = await import("../../lib/email/send");

const mail = { to: "alice@demo.test", subject: "Objet", html: "<p>contenu secret</p>" };

describe("envoi d'un e-mail par Resend (sendEmail)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it("sans clé : « config », aucune requête", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await sendEmail(mail)).toEqual({ ok: false, reason: "config" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("avec clé : requête HTTPS vers Resend, expéditeur par défaut", async () => {
    vi.stubEnv("RESEND_API_KEY", "cle-factice");
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    expect(await sendEmail(mail)).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(init.body).from).toBe("Smart Collab <onboarding@resend.dev>");
  });
  it("refus ou réseau coupé : « refused » / « network », sans la clé ni le contenu dans les journaux", async () => {
    vi.stubEnv("RESEND_API_KEY", "cle-factice");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 403 })));
    expect(await sendEmail(mail)).toEqual({ ok: false, reason: "refused" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("coupé")));
    expect(await sendEmail(mail)).toEqual({ ok: false, reason: "network" });
    const written = JSON.stringify(log.mock.calls);
    expect(written).not.toContain("cle-factice");
    expect(written).not.toContain("contenu secret");
  });
});
