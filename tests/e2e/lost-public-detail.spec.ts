import { test, expect, type APIRequestContext } from "@playwright/test";
import { FIXTURE_ORIGIN as api } from "./origins";

const id = "e2e-lost-searching-dog";
const path = "/lost/" + id;
const title = "E2E 찾는 중 강아지";
const hidden = /E2E-PRIVATE-PHONE|E2E 작성자 1|E2E 서울 중구|e2e-breed-dog/;

async function setScenario(request: APIRequestContext, scenario: string) {
  const res = await request.post(api + "/__scenario", { data: { scenario } });
  expect(res.ok()).toBeTruthy();
}

test.beforeEach(async ({ page, baseURL, request }) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "127.0.0.1", "local fixture only");
  await setScenario(request, "default");
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1"
    ? route.continue() : route.abort("blockedbyclient"));
});

test.afterEach(async ({ request }) => { await setScenario(request, "default"); });

test.describe("public post before hydration", () => {
  test.use({ javaScriptEnabled: false });

  test("both viewport sizes show only the article summary, with a fallback share card", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      expect(await response!.text()).not.toMatch(hidden);
      await expect(page.locator("main h1")).toHaveText(title);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.getByText("E2E 실종 소식 설명 1", { exact: true })).toBeVisible();
      for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
        await expect(page.locator(selector)).toHaveAttribute("content", "https://findmypet.platformholder.site/og.jpg");
      }
      const article = JSON.parse(await page.locator('main script[type="application/ld+json"]').textContent() ?? "{}");
      expect(article.headline).toBe(title);
      expect(article.datePublished).toBeUndefined();
    }
  });
});

test("client lookup preserves viewer controls independently of the anonymous summary", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.name));
  const res = await page.goto(path);
  expect(await res!.text()).not.toMatch(hidden);
  await expect(page.getByRole("button", { name: "즐겨찾기", exact: true })).toBeVisible();
  await expect(page.locator("main h1")).toHaveText(title);
  await expect(page.getByRole("button", { name: "삭제", exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("only confirmed missing posts return 404 and transient errors recover", async ({ request }) => {
  for (const agent of ["Yeti/1.1", "Googlebot/2.1", "Mozilla/5.0"]) {
    const cases = ["missing", "missing-legacy", "invalid", "rate", "unavailable", "default"];
    if (agent === "Yeti/1.1") cases.unshift("timeout");
    for (const state of cases) {
      await setScenario(request, state);
      const res = await request.get(path, { headers: { "User-Agent": agent } });
      const html = await res.text();
      const counts = (await (await request.get(api + "/__requests")).json()).counts;
      expect(counts["/api/v1/post/" + id], state).toBe(1);
      expect(res.headers()["x-fmp-lost-result"]).toBeUndefined();
      expect(html).not.toMatch(hidden);
      if (state === "default") {
        expect(res.status()).toBe(200);
        expect(html).toContain(title);
        expect(html).toContain('rel="canonical" href="https://findmypet.platformholder.site' + path + '"');
        expect(html).not.toMatch(/<meta[^>]+name="robots"[^>]+noindex/i);
      } else if (state.startsWith("missing")) {
        expect(res.status(), state).toBe(404);
      } else {
        expect(res.status(), state).toBe(503);
        expect(res.headers()["retry-after"]).toBe("60");
        expect(res.headers()["cache-control"]).toMatch(/no-store/);
        expect(res.headers()["x-robots-tag"] ?? "").not.toMatch(/noindex/i);
        expect(html).not.toMatch(/noindex/i);
        expect(html).toContain("다시 시도");
      }
    }
  }
});
