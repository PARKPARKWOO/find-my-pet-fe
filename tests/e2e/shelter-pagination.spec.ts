import { expect, test } from "@playwright/test";
import { FIXTURE_ORIGIN as fixture } from "./origins";

const site = "https://findmypet.platformholder.site";
const second = "/abandonment?page=2";

test.beforeEach(async ({ request, page, baseURL }) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "127.0.0.1", "local only");
  expect((await request.post(fixture + "/__scenario", { data: { scenario: "paged" } })).ok()).toBe(true);
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1"
    ? route.continue() : route.abort("blockedbyclient"));
});

test.afterEach(async ({ request }) => {
  await request.post(fixture + "/__scenario", { data: { scenario: "default" } });
});

test.describe("server-rendered pagination", () => {
  test.use({ javaScriptEnabled: false });
  test("public next and previous links lead to visible, self-canonical pages without scripts", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/abandonment");
    const next = page.getByRole("link", { name: "다음 페이지" });
    await expect(next).toHaveAttribute("href", second);
    await next.click();
    await expect(page).toHaveURL(/\/abandonment\?page=2$/);
    await expect(page.locator('main a[href="/abandonment/e2e-abandoned-4"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/abandonment/e2e-abandoned-1"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + second);
    await expect(page.getByRole("link", {name:"2페이지"})).toHaveAttribute("aria-current", "page");
    await expect(next).toHaveCount(0);
    const previous = page.getByRole("link", { name: "이전 페이지" });
    await expect(previous).toHaveAttribute("href", "/abandonment");
    await previous.click();
    await expect(page.locator('main a[href="/abandonment/e2e-abandoned-1"]').first()).toBeVisible();
  });
});

test("invalid, repeated, default and filtered page queries stay out of public pagination", async ({request}) => {
  for (const [query, target] of [
    ["page=1", "/abandonment"], ["page=02", second], ["page=2&page=3", second],
    ["page=01&status=CLOSED", "/abandonment?status=CLOSED"],
  ]) {
    const res = await request.get("/abandonment?" + query, {maxRedirects:0});
    expect(res.status()).toBe(308);
    expect(new URL(res.headers().location, site).href).toBe(site + target);
  }
  for (const invalid of ["0", "2e2", "3", "99999999999999999999"]) {
    expect((await request.get("/abandonment?page=" + invalid)).status(), invalid).toBe(404);
  }
  for (const query of ["status=CLOSED","status=ALL","type=CAT", "sido=11"]) {
    const html = await (await request.get("/abandonment?" + query)).text();
    expect(html).toMatch(/name="robots"[^>]*noindex/);
    expect(html).not.toContain('href="/abandonment/e2e-abandoned-1"');
  }
});

test("page two hydrates its own seed and keeps metadata in sync with browser navigation", async ({page, request}) => {
  await page.goto(second);
  await page.waitForLoadState("networkidle");
  const {queries} = await (await request.get(fixture + "/__requests")).json();
  expect(queries["/api/v1/abandoned-animals"].map((q: {pageNo:string}) => q.pageNo)).toEqual(["2"]);
  await page.getByRole("button", { name: "공고 종료", exact: true }).click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goBack();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + second);
  await expect(page.locator('main a[href="/abandonment/e2e-abandoned-4"]').first()).toBeVisible();
});
