import { test, expect, type APIRequestContext } from "@playwright/test";

import { FIXTURE_ORIGIN as fixture } from "./origins";
const detail = "/abandonment/e2e-abandoned-1";
const apiPath = "/api/v1/abandoned-animals";
const agents = ["Mozilla/5.0", "Yeti/1.1", "Googlebot/2.1"];

async function scenario(request: APIRequestContext, scenario: string) {
  const res = await request.post(fixture + "/__scenario", { data: { scenario } });
  expect(res.ok()).toBeTruthy();
}

test.beforeEach(async ({ request, page, baseURL }) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "127.0.0.1", "local fixture only");
  await scenario(request, "default");
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1"
    ? route.continue() : route.abort("blockedbyclient"));
});

test.afterEach(async ({ request }) => { await scenario(request, "default"); });

for (const [path, link, endpoint] of [
  ["/abandonment", detail, apiPath],
  ["/lost", "/lost/e2e-lost-searching-dog", "/api/v1/posts"],
] as const) {
  test(path + " renders anonymous HTML, hydrates once and retries a failed first read", async ({ page, request }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await scenario(request, "default");
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const html = await response!.text();
      expect(html).toContain('href="' + link + '"');
      expect(html).not.toMatch(/E2E 작성자|E2E-전화-|E2E 보호소 주소/);
      const target = page.locator('main a[href="' + link + '"]').first();
      await expect(target).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { counts } = await (await request.get(fixture + "/__requests")).json();
      expect(counts[endpoint]).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await scenario(request, "all-fail");
      await page.reload();
      const retry = page.getByRole("button", { name: "다시 시도", exact: true });
      await expect(retry).toBeVisible();
      await scenario(request, "default");
      await retry.click();
      await expect(target).toBeVisible();
    }
  });
}

test("shelter page and filters do not refetch the default page", async ({ page, request }) => {
  await scenario(request, "paged");
  await page.goto("/abandonment");
  await page.getByRole("button", { name: "다음 페이지" }).first().click();
  await expect(page.locator('a[href="/abandonment/e2e-abandoned-4"]').first()).toBeVisible();
  await page.getByRole("button", { name: "공고 종료", exact: true }).click();
  await expect(page.locator('main a[href="' + detail + '"]').first()).toBeVisible();
  await expect(page).toHaveURL(/status=CLOSED/);
  const { queries } = await (await request.get(fixture + "/__requests")).json();
  expect(queries[apiPath].map((x: { noticeStatus: string; pageNo: string }) =>
    [x.noticeStatus, x.pageNo])).toEqual([["OPEN", "1"], ["OPEN", "2"], ["CLOSED", "1"]]);
  await scenario(request, "paged");
  await page.reload();
  await expect(page.locator('main a[href="' + detail + '"]').first()).toBeVisible();
  const afterReload = await (await request.get(fixture + "/__requests")).json();
  expect(afterReload.queries[apiPath].map((q: { noticeStatus: string }) => q.noticeStatus)).toEqual(["CLOSED"]);
});

for (const agent of agents) {
  test("separates temporary failures, missing, closed and reopened notices for " + agent, async ({ request }) => {
    for (const state of ["unavailable", "invalid", "rate", "timeout", "default", "missing", "missing-legacy", "closed", "default"]) {
      await scenario(request, state);
      const res = await request.get(detail, { headers: { "User-Agent": agent } });
      const html = await res.text();
      const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);
      expect(res.headers()["x-fmp-shelter-result"]).toBeUndefined();
      const { counts } = await (await request.get(fixture + "/__requests")).json();
      expect(counts["/api/v1" + detail.replace("/abandonment/", "/abandoned-animals/")], state).toBe(1);
      if (["unavailable", "invalid", "rate", "timeout"].includes(state)) {
        expect(res.status(), state).toBe(503);
        expect(res.headers()["retry-after"]).toBe("60");
        expect(res.headers()["cache-control"]).toMatch(/no-store/);
        expect(res.headers()["x-robots-tag"] ?? "").not.toMatch(/noindex/i);
        expect(noindex).toBeFalsy();
        expect(html).toContain("다시 시도");
      } else if (state.startsWith("missing")) {
        expect(res.status(), state).toBe(404);
      } else {
        expect(res.status(), state).toBe(200);
        expect(noindex, state).toBe(state === "closed");
        expect(html).toContain('rel="canonical" href="https://findmypet.platformholder.site' + detail + '"');
      }
    }
  });
}

test.describe("server-rendered public lists", () => {
  test.use({ javaScriptEnabled: false });

  test("detail links are visible in main without JavaScript", async ({ page }) => {
    // A streamed Suspense segment can contain valid hrefs in a hidden div outside main.
    // The links must be usable even if the browser never runs the reveal script.
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [path, link] of [
        ["/abandonment", detail],
        ["/lost", "/lost/e2e-lost-searching-dog"],
      ] as const) {
        const response = await page.goto(path, { waitUntil: "load" });
        expect(response?.status()).toBe(200);
        await expect(page.locator('main a[href="' + link + '"]').first()).toBeVisible({ timeout: 2000 });
        await expect(page.getByText("목록을 불러오는 중이에요.")).toHaveCount(0);
      }
    }
  });
});
