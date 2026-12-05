import { chromium } from "@playwright/test";
const OUT = process.argv[2];
const browser = await chromium.launch();
const errs = [];
for (const [w, h, tag] of [[1440, 900, "desk"], [390, 844, "mob"]]) {
  for (const [theme, loc] of [["light", "fr"], ["dark", "en"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await ctx.addCookies([["NEXT_LOCALE", loc], ["sc-theme", theme]].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errs.push(`${tag}-${theme}: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errs.push(`${tag}-${theme}: ${m.text()}`));
    await page.goto("http://localhost:3100/?ecran=settings");
    await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
    await page.screenshot({ path: `${OUT}/${tag}-${theme}-settings.png`, fullPage: true });
    await page.locator("[data-open=personalization]").first().click();
    const nav = page.getByTestId("personalization-nav");
    await nav.waitFor();
    for (const s of ["icons", "bars", "windows", "period", "wizard", "email"]) {
      const b = nav.locator(`[data-section=${s}]`);
      if (!(await b.count())) { errs.push(`${tag}-${theme}: no section ${s}`); continue; }
      await b.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${tag}-${theme}-${s}.png`, fullPage: true });
    }
    // overflow horizontal
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    errs.push(`${tag}-${theme}: overflowX=${ov}`);
    await ctx.close();
  }
}
console.log(errs.join("\n"));
await browser.close();
