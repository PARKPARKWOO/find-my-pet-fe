import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { APP_ORIGIN, FIXTURE_ORIGIN as api, productionBuild } from "./origins";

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

test.describe("optional phone", () => {
  const endpoint = api + "/api/v1/post/" + id;
  const compositionKey = "fmp:flyer:composition:v1";
  const coordinate = { lat: 37.56, lng: 126.98 };

  async function showPost(page: Page, fields: Record<string, unknown>) {
    await page.route(endpoint, async route => {
      if (route.request().method() !== "GET") return route.fallback();
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, data: { ...body.data, ...fields } } });
    });
    await page.goto(path);
    await expect(page.getByText("E2E 작성자 1", { exact: true })).toBeVisible();
  }

  test("expired photo recovers once, stays stable for sharing and printing, and stops after removal", async ({ page, request }) => {
    await setScenario(request, "signed-photo");
    await page.clock.install();
    const stable = "/media/lost/" + id + "/00000000-0000-4000-8000-000000000001";
    let calls = 0;
    await page.route("**/media/lost/**", async route => {
      calls++;
      if (calls === 1) return route.fulfill({ status: 403 });
      return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>' });
    });
    await showPost(page, { isMine: true, phoneNum: "" });
    const photo = page.getByRole("img", { name: title + " 사진 1" });
    await expect.poll(() => photo.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(20);
    expect(calls).toBe(2);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://findmypet.platformholder.site" + stable);
    expect(await page.content()).not.toContain("X-Amz-");
    await page.clock.fastForward(3601000);
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await expect.poll(() => calls).toBe(3);
    await page.getByRole("button", { name: "전단지 QR" }).click();
    const flyer = page.getByRole("dialog").locator("img");
    expect(await flyer.evaluate(el => (el as HTMLImageElement).src)).toBe(APP_ORIGIN + stable);
    await expect.poll(() => flyer.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(20);
    const res = await request.get(stable, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["cache-control"]).toContain("no-store");
    await setScenario(request, "default");
    expect((await request.get(stable, { maxRedirects: 0 })).status()).toBe(404);
  });

  test("list hides signatures, stops retrying and recovers when back online", async ({ page, request }) => {
    await setScenario(request, "signed-photo");
    let failures = 0;
    await page.route("**/media/lost/**", route => ++failures <= 2
      ? route.fulfill({ status: 503 })
      : route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>' }));
    const res = await page.goto("/lost");
    expect(await res!.text()).not.toContain("X-Amz-");
    await expect(page.locator("[data-photo-unavailable]").first()).toBeVisible();
    expect(failures).toBe(2);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.locator('main img[src^="/media/lost/"]').first()).toBeVisible();
    await expect(page.locator("[data-photo-unavailable]")).toHaveCount(0);
  });

  test("empty contact links to the login-gated report form", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await showPost(page, { phoneNum: "", openChatUrl: " ", coordinate });
    const main = page.locator("main");
    await expect(main.getByText("연락처", { exact: true })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "오픈 채팅" })).toHaveCount(0);
    const report = main.getByRole("link", { name: /목격 제보/ });
    await expect(report).toHaveAttribute("href", "#sightings");
    await expect(main.getByText(/로그인 후.*제보/)).toBeVisible();
    await report.click();
    await expect(page.locator("#sightings")).toBeFocused();
    await expect(page.getByRole("button", { name: /여기서 봤어요/ })).toBeDisabled();
  });

  test("a signed-in neighbor can submit a sighting without a phone and log out", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"], { origin: APP_ORIGIN });
    await context.setGeolocation({ latitude: 37.1, longitude: 127.2 });
    const headers = {
      "access-control-allow-origin": APP_ORIGIN,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    };
    const reports: unknown[] = [];
    let signedIn = true;
    let refuse = true;
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    let reads = 0;
    page.on("request", request => { if (request.url() === endpoint && request.method() === "GET") reads++; });
    for (const url of [api + "/api/v1/user/me", api + "/api/v1/auth/token/revoke", endpoint + "/sighting", endpoint + "/sightings"]) {
      await page.route(url, async route => {
        const request = route.request();
        if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
        const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
        if (url.endsWith("/me")) {
          return signedIn ? ok({ name: "테스트", role: "ROLE_USER", email: "test@example.invalid" })
            : route.fulfill({ headers, status: 401 });
        }
        if (url.endsWith("/sightings")) return ok([]);
        if (request.method() !== "POST") return route.abort();
        if (url.endsWith("/revoke")) signedIn = false;
        else if (refuse) {
          refuse = false;
          await held;
          return route.fulfill({ headers, status: 403, json: { success: false } });
        } else reports.push(request.postDataJSON());
        return ok(null);
      });
    }
    await showPost(page, { phoneNum: "", openChatUrl: null, coordinate });
    await page.getByRole("link", { name: "목격 제보하러 가기" }).click();
    await page.getByRole("button", { name: /여기서 봤어요/ }).click();
    await page.locator("#sightings input").fill("공원 방향");
    const send = page.getByRole("button", { name: "제보하기", exact: true });
    await send.click();
    await expect(send).toBeDisabled(); // A second tap would report it twice.
    release();
    const unsure = page.getByText("등록됐는지 확인하지 못했어요. 다시 보내기 전에 아래 목록을 확인해 주세요.");
    await expect(unsure).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#sightings input")).toHaveValue("공원 방향");
    await send.click();
    await expect.poll(() => reports).toEqual([{ lat: 37.1, lng: 127.2, note: "공원 방향" }]);
    await expect(unsure).toHaveCount(0);
    if (productionBuild) expect(reads).toBe(1);
    await page.getByRole("button", { name: "내 계정 메뉴" }).click();
    await page.getByRole("button", { name: "로그아웃" }).click();
    await expect(page.getByRole("button", { name: "로그인", exact: true })).toBeVisible();
    expect(signedIn).toBe(false);
  });

  test("post flyer keeps the QR without persisting the override", async ({ page, baseURL }) => {
    await page.addInitScript(key => {
      localStorage.setItem(key, JSON.stringify({ enabled: { qr: false } }));
    }, compositionKey);
    await showPost(page, { phoneNum: " ", coordinate, isMine: true });
    await page.getByRole("button", { name: "전단지 QR" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("연락처", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText(/전화로/)).toHaveCount(0);
    const qr = dialog.getByRole("checkbox", { name: /^QR/ });
    await expect(qr).toBeChecked();
    await expect(qr).toBeDisabled();
    await expect(dialog.getByText(baseURL + path, { exact: true })).toBeVisible();
    await expect(dialog.getByText(/로그인 후.*목격 제보/)).toBeVisible();
    await dialog.getByRole("checkbox", { name: "사진" }).uncheck();
    await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).enabled, compositionKey))
      .toMatchObject({ qr: false, contact: true, photo: false });
  });

  test("ordinary phone survives and no report link appears without coordinates", async ({ page }) => {
    const digits = "010" + "0".repeat(8);
    await showPost(page, { phoneNum: digits, isMine: true, coordinate: null });
    await expect(page.getByText(digits, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /목격 제보/ })).toHaveCount(0);
    await page.getByRole("button", { name: "전단지 QR" }).click();
    await expect(page.getByRole("dialog").getByText("010-0000-0000")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "QR" })).toBeEnabled();
  });

  test("closed posts never offer a contact or a sighting action", async ({ page }) => {
    await showPost(page, { missingAnimalStatus: "FOUND", coordinate, openChatUrl: "https://open.kakao.com/o/example" });
    const main = page.locator("main");
    await expect(main.getByText("E2E-PRIVATE-PHONE")).toHaveCount(0);
    await expect(main.getByRole("link", { name: /오픈 채팅|목격 제보/ })).toHaveCount(0);
    await expect(main.getByRole("button", { name: /여기서 봤어요/ })).toHaveCount(0);
  });
});
