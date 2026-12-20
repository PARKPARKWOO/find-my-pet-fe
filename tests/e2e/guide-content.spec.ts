import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const guides = ["lost-dog", "dog-walk-safety", "cat-escape-prevention", "found-animal", "shelter-adoption"];
const guideRoutes = ["/guide", "/faq", ...guides.map((slug) => `/guide/${slug}`)];

async function abortNonLoopback(page: Page) {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") await route.continue();
    else await route.abort("blockedbyclient");
  });
}

async function structuredData(page: Page, type: string) {
  const entries = await page.locator('script[type="application/ld+json"]').allTextContents();
  const entry = entries.map((value) => JSON.parse(value)).find((data) => data["@type"] === type);
  expect(entry, `${type} on ${page.url()}`).toBeDefined();
  return entry;
}

test.beforeEach(async ({ page }) => abortNonLoopback(page));

test("guide migration keeps redirects, one heading, metadata, and responsive width", async ({ page, request }) => {
  test.slow();
  const redirects = [
    ["/posts", "/guide"],
    ["/posts/dog-missing-guide", "/guide/lost-dog"],
    ["/posts/dog-escape-while-walking", "/guide/dog-walk-safety"],
    ["/posts/cat-escape-reasons-and-solutions", "/guide/cat-escape-prevention"],
  ] as const;
  for (const [source, destination] of redirects) {
    const redirect = await request.get(source, { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(new URL(redirect.headers().location, redirect.url()).pathname).toBe(destination);
  }
  for (const path of ["/posts/not-a-guide", "/guide/not-a-guide"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
  }
  for (const path of guideRoutes) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const canonical = `https://findmypet.platformholder.site${path}`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
    if (path.startsWith("/guide/")) {
      const article = await structuredData(page, "Article");
      expect(article.url).toBe(canonical);
      await expect(page.locator("main h1")).toHaveText(article.headline);
      await expect(page.locator("article")).toContainText(article.description);
      const dates = page.locator("article header time");
      await expect(dates).toHaveCount(3);
      await expect(dates.nth(0)).toHaveAttribute("datetime", article.datePublished);
      await expect(dates.nth(1)).toHaveAttribute("datetime", article.dateModified);
      expect(article.citation.length).toBeGreaterThan(0);
      for (const url of article.citation) {
        await expect(page.locator(`article footer a[href="${url}"]`)).toBeVisible();
      }
    }
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.locator("html").evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${path} must not overflow at ${width}px`,
      ).toBeTruthy();
    }
  }

  await page.goto("/guide/lost-dog", { waitUntil: "domcontentloaded" });
  const howTo = await structuredData(page, "HowTo");
  expect(howTo.step).toHaveLength(6);
  for (const step of howTo.step) {
    const item = page.locator(new URL(step.url).hash);
    await expect(item.locator("h3")).toHaveText(step.name);
    await expect(item).toContainText(step.text);
  }
  await page.goto("/guide", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle(/반려동물 실종 시 대처법/);
  await expect(page.locator("#수색")).toHaveCount(1);
  await expect(page.locator("#전단지")).toHaveCount(1);

  await page.goto("/faq#shelter-return", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#shelter-return")).toHaveCount(1);
  const faq = await structuredData(page, "FAQPage");
  const questions = page.locator("main dt");
  const answers = page.locator("main dd > p:first-child");
  expect(faq.mainEntity).toHaveLength(10);
  await expect(questions).toHaveCount(faq.mainEntity.length);
  for (const [index, entry] of faq.mainEntity.entries()) {
    await expect(questions.nth(index)).toHaveText(entry.name);
    await expect(answers.nth(index)).toHaveText(entry.acceptedAnswer.text);
    await expect(answers.nth(index)).toBeVisible();
  }

  await page.goto("/", { waitUntil: "domcontentloaded" });
  for (const href of [
    "/guide/lost-dog",
    "/faq#shelter-return",
    "/guide/shelter-adoption",
    "/guide/dog-walk-safety",
  ]) {
    await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible();
  }
});

test("guide hubs and a guide detail have no serious or critical axe violations", async ({ page }) => {
  test.slow();
  for (const path of ["/guide", "/faq", "/guide/lost-dog"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter((item) => item.impact === "serious" || item.impact === "critical"),
      `${path} high-impact axe violations`,
    ).toEqual([]);
  }
});

test("guide pages remain useful without JavaScript", async ({ browser, baseURL }) => {
  test.slow();
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await abortNonLoopback(page);
  try {
    for (const path of ["/guide", "/faq", "/guide/found-animal"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main")).toContainText(/안내|동물|보호/);
      await expect(page.getByRole("link").first()).toBeVisible();
    }
    await page.goto("/guide/found-animal", { waitUntil: "domcontentloaded" });
    await expect(page.locator('a[href^="https://www.animal.go.kr/"]').first()).toBeVisible();
    for (const path of ["/", "/guide", "/guide/lost-dog"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const flyer = page.locator('a[href="/flyer"]').filter({ hasText: "가입 없이 실종 전단지 만들기" });
      await expect(flyer.first()).toBeVisible();
    }
  } finally { await context.close(); }
});
