import { expect, test } from "@playwright/test";
import { FIXTURE_ORIGIN } from "./origins";

const key = "fmp:flyer:draft:v1";
test.beforeEach(async ({ page, baseURL }) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "127.0.0.1", "fixture only");
  await page.route("**/*", r => new URL(r.request().url()).hostname === "127.0.0.1"
    ? r.continue() : r.abort());
});

test("standalone flyer explains retention, prints without a photo and clears drafts across tabs", async ({ page, context }) => {
  await page.goto("/flyer");
  await expect(page.getByText(/가입 없이.*PDF/).first()).toBeVisible({ timeout: 2500 });
  await expect(page.getByText(/자동으로 만료되지/)).toBeVisible();
  const print = page.getByRole("button", { name: "전단지 인쇄하기", exact: true });
  await expect(print).toBeDisabled();
  await page.fill("#flyer-title", "예시 전단지");
  await expect(print).toBeDisabled();
  await page.fill("#flyer-phone", "TEST");
  await page.fill("#flyer-place", "모의 장소");
  await expect(print).toBeEnabled();
  await page.reload();
  await expect(page.locator("#flyer-phone")).toHaveValue("TEST");
  const second = await context.newPage();
  await second.route("**/*", r => new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort());
  await second.goto("/flyer");
  await expect(second.locator("#flyer-title")).toHaveValue("예시 전단지");
  const clear = page.getByRole("button", { name: "초안 지우기", exact: true });
  await clear.click();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(page.locator("#flyer-place")).toHaveValue("모의 장소");
  await clear.click();
  await page.getByRole("button", { name: "삭제 확인", exact: true }).click();
  await expect(print).toBeDisabled();
  await expect(second.locator("#flyer-phone")).toHaveValue("");
  await page.reload();
  await expect(page.locator("#flyer-title")).toHaveValue("");
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  await second.close();
});

test("flyer still works and warns when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
    get() { throw new DOMException("blocked", "SecurityError"); },
  }));
  await page.goto("/flyer");
  await expect(page.getByText(/저장소를 사용할 수/)).toBeVisible({ timeout: 2500 });
  await page.fill("#flyer-title", "예시 전단지");
  await page.fill("#flyer-phone", "TEST");
  await expect(page.getByRole("button", { name: "전단지 인쇄하기", exact: true })).toBeEnabled();
});

test("sitemap rejects a failed source and recovers on the next request", async ({ request }) => {
  const set = async (scenario: string) => {
    expect((await request.post(FIXTURE_ORIGIN + "/__scenario", { data: { scenario } })).ok()).toBe(true);
  };
  try {
    await set("all-fail");
    const failure = await request.get("/sitemap.xml");
    expect(failure.status()).toBe(503);
    expect(failure.headers()["retry-after"]).toBe("60");
    expect(failure.headers()["cache-control"]).toContain("no-store");
    expect(await failure.text()).not.toContain("<urlset");
  } finally {
    await set("default");
  }
  const good = await request.get("/sitemap.xml");
  expect(good.status()).toBe(200);
  expect(good.headers()["content-type"]).toContain("xml");
  expect(await good.text()).toContain("/abandonment/e2e-abandoned-1</loc>");
});
