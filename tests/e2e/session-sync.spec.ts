import { expect, test, type BrowserContext } from "@playwright/test";
import { APP_ORIGIN, FIXTURE_ORIGIN, productionBuild } from "./origins";

const api = FIXTURE_ORIGIN + "/api/v1";
const owner = { email: "owner@example.invalid", name: "회원 가", role: "ROLE_ADMIN" };
const other = { email: "other@example.invalid", name: "회원 나", role: "ROLE_USER" };
const noEmail = { id: "00000000-0000-4000-8000-000000000201", email: "null", name: "회원 다", role: "ROLE_USER" };
const headers = {
  "access-control-allow-origin": APP_ORIGIN,
  "access-control-allow-credentials": "true",
  "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
  "access-control-allow-headers": "content-type",
};

async function mockAuth(context: BrowserContext) {
  const session = {
    user: owner as { id?: string; email: string; name: string; role: string } | null,
    outage: 0,
    refusals: 0,
    failRevoke: false,
    checks: [] as string[],
    revokes: 0,
    writes: 0,
    privateReads: 0,
    failPost: false,
  };
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === APP_ORIGIN) return route.continue();
    if (!request.url().startsWith(api + "/")) return route.abort();
    const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
    const deny = () => route.fulfill({ headers, status: 401, json: { success: false } });
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    switch (url.pathname.slice("/api/v1".length)) {
      case "/user/me":
        session.checks.push(new URL(request.frame().url()).pathname);
        if (session.outage) return route.fulfill({ headers, status: session.outage, json: { success: false } });
        return session.user ? ok(session.user) : deny();
      case "/auth/token/revoke":
        session.revokes++;
        if (session.failRevoke) return route.fulfill({ headers, status: 503, json: { success: false } });
        session.user = null;
        return ok(null);
      case "/posts/mine":
      case "/me/bookmarks":
      case "/notifications":
        session.privateReads++;
        if (session.refusals) {
          session.refusals--;
          return route.fulfill({ headers, status: 403, json: { success: false } });
        }
        return ok([]);
      case "/notifications/unread-count":
        return ok({ unread: 0 });
      case "/breeds":
        return ok([]);
      case "/post":
        session.writes++;
        return session.failPost ? deny() : ok(null);
      default:
        return route.continue();
    }
  });
  return session;
}

test.beforeEach(({ baseURL }) => {
  test.skip(baseURL !== APP_ORIGIN || new URL(APP_ORIGIN).hostname !== "127.0.0.1", "local fixtures only");
  if (!productionBuild) test.slow(); // Per-route dev compilation may be slow.
});

test("비로그인은 저장된 사용자 정보나 관리자 권한으로 개인 화면을 열 수 없다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.user = null;
  await page.addInitScript(() => {
    localStorage.setItem("email", "stale@example.invalid");
    localStorage.setItem("role", "ROLE_ADMIN");
    localStorage.setItem("name", "이전 사용자");
  });
  for (const path of ["/profile", "/register", "/edit/example", "/notifications"]) {
    await page.goto(path);
    await expect(page.getByRole("status").filter({ hasText: "로그인 후 이용" })).toBeVisible();
    await expect(page.getByLabel("제목", { exact: true })).toHaveCount(0);
    await expect(page.getByText("이전 사용자")).toHaveCount(0);
    await expect(page.getByLabel("닉네임")).toHaveCount(0);
    expect(await page.evaluate(() => ["email", "name", "role"].some(key => localStorage.getItem(key)))).toBe(false);
  }
  expect(session.privateReads).toBe(0);
  expect(session.writes).toBe(0);
});

test("다른 탭의 로그아웃이 작성 화면과 프로필을 닫고 새 사용자에게 초안을 넘기지 않는다", async ({ page, context, request }) => {
  // Compile before opening additional tabs so a dev hot reload cannot invalidate the session.
  if (!productionBuild) await request.get(APP_ORIGIN + "/auth/kakao");
  const session = await mockAuth(context);
  const profile = await context.newPage();
  const control = await context.newPage();
  await page.goto("/register");
  const title = page.getByLabel("제목", { exact: true });
  await expect(page.getByLabel("닉네임")).toBeVisible();
  await title.fill("공유하면 안 되는 초안");
  await profile.goto("/profile");
  await expect(profile.getByText(owner.email, { exact: true })).toBeVisible();
  await control.goto("/");
  await control.getByRole("button", { name: "내 계정 메뉴" }).click();
  await control.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(title).toHaveCount(0);
  await expect(profile.getByText(owner.email, { exact: true })).toHaveCount(0);
  await expect(profile.getByRole("status").filter({ hasText: "로그인 후 이용" })).toBeVisible();
  expect(session.revokes).toBe(1);
  session.user = other;
  const before = session.checks.length;
  await control.goto("/auth/kakao");
  await expect(control).toHaveURL(APP_ORIGIN + "/");
  await expect(profile.getByText(other.email, { exact: true })).toBeVisible();
  await expect(title).toHaveValue("");
  await expect(page.getByLabel("닉네임")).toHaveCount(0);
  const checks = session.checks.slice(before).sort();
  expect(checks.filter(path => path === "/auth/kakao")).toHaveLength(1);
  expect([...new Set(checks)]).toEqual(["/auth/kakao", "/profile", "/register"]);
  if (productionBuild) expect(checks).toHaveLength(3);
  expect(session.writes).toBe(0);
  const marker = await profile.evaluate(() => localStorage.getItem("fmp:session"));
  expect(marker).toMatch(/^check:[a-f0-9-]+$/i);
  expect(await profile.evaluate(() => ["email", "name", "role"].some(key => localStorage.getItem(key)))).toBe(false);
});

test("401 후 같은 계정 로그인 때만 편집 초안을 복구하고 다음 계정으로 넘기지 않는다", async ({ page, context }) => {
  const session = await mockAuth(context);
  const control = await context.newPage();
  const path = "/edit/00000000-0000-4000-8000-000000000101";
  let failRead = false;
  await page.route(api + "/post/*", route => route.fulfill(failRead ? { headers, status: 503 } : {
    headers, json: { success: true, data: {
      isMine: true, title: "강아지", phoneNum: "", time: "2020-02-01T10:00:00", place: "테스트",
      gender: "male", gratuity: 0, description: "테스트", openChatUrl: null,
      coordinate: { lat: 37.1, lng: 127.2 }, animalType: "DOG", missingAnimalStatus: "SEARCHING", breedId: null,
    } },
  }));
  await page.addInitScript(() => Object.assign(window, { kakao: { maps: { load() {} } } }));
  await page.goto(path);
  const title = page.getByLabel("제목", { exact: true });
  await title.fill("저장되지 않은 수정");
  session.failPost = true;
  session.user = null;
  await page.getByRole("button", { name: "수정하기" }).click();
  await expect(page.getByText(/작성 중인 내용을 숨겼어요/)).toBeVisible();
  await expect(title).toBeHidden();
  session.user = owner;
  failRead = true;
  await control.goto("/auth/kakao");
  await expect(control).toHaveURL(APP_ORIGIN + "/");
  await expect(title).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(title).toHaveValue("저장되지 않은 수정");
  failRead = false;
  session.user = other;
  await control.goto("/auth/kakao");
  await expect(control).toHaveURL(APP_ORIGIN + "/");
  await expect(title).toHaveValue("강아지");
  expect(session.writes).toBe(1);
});

test("요청이 한 번 거절돼도 로그인이 유효하면 작성 중인 글을 그대로 둔다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.user = noEmail;
  await page.goto("/register");
  const title = page.getByLabel("제목", { exact: true });
  await title.fill("이어서 쓸 글");
  const checks = session.checks.length;
  session.refusals = 1;
  await page.getByRole("button", { name: "알림" }).click();
  await expect.poll(() => session.checks.length).toBe(checks + 1);
  expect(session.refusals).toBe(0);
  await expect(page.getByText("새 알림이 없습니다.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(title).toBeVisible();
  await expect(title).toHaveValue("이어서 쓸 글");
  await expect(page.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();
});

test("확인에 실패해 숨긴 글은 같은 탭에서 다시 확인하면 되살아난다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.user = noEmail;
  const neighbor = await context.newPage();
  await neighbor.goto("/flyer");
  await page.goto("/register");
  const title = page.getByLabel("제목", { exact: true });
  await title.fill("이어서 쓸 글");
  const signal = () => neighbor.evaluate(() => localStorage.setItem("fmp:session", "check:" + crypto.randomUUID()));

  session.outage = 503;
  await signal();
  await expect(page.getByText(/작성 중인 내용을 숨겼어요/)).toBeVisible();
  await expect(title).toBeHidden();
  session.outage = 0;
  await page.getByRole("button", { name: "다시 확인" }).click();
  await expect(title).toBeVisible();
  await expect(title).toHaveValue("이어서 쓸 글");

  // A valid cookie can be refused for a moment while the auth server restarts.
  session.outage = 403;
  await signal();
  await expect(page.getByText(/작성 중인 내용을 숨겼어요/)).toBeVisible();
  session.outage = 0;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(title).toBeVisible();
  await expect(title).toHaveValue("이어서 쓸 글");
});

test("첫 확인이 실패하면 로그인을 요구하지 않고 다시 확인하게 한다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.outage = 503;
  await page.goto("/profile");
  await expect(page.getByText(/로그인 상태를 확인하지 못했어요/)).toBeVisible();
  await expect(page.getByText(/로그인 후 이용/)).toHaveCount(0);
  session.outage = 0;
  await page.getByRole("button", { name: "다시 확인" }).click();
  await expect(page.getByText(owner.email, { exact: true })).toBeVisible();
});

test("로그아웃을 확인하지 못하면 따라 할 수 있는 방법을 안내한다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.failRevoke = true;
  await page.goto("/");
  const menu = page.getByRole("button", { name: "내 계정 메뉴" });
  await menu.click();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page.getByText(/새로고침한 뒤 다시 로그아웃/).first()).toBeVisible();
  session.failRevoke = false;
  await page.reload();
  await menu.click();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인", exact: true })).toBeVisible();
  expect(session.revokes).toBe(2);
});

test("브라우저가 탭 사이 통신을 막아도 화면이 열린다", async ({ page, context }) => {
  await mockAuth(context);
  await page.addInitScript(() => {
    Object.assign(window, { BroadcastChannel: class { constructor() { throw new DOMException("blocked", "SecurityError"); } } });
  });
  await page.goto("/flyer");
  await expect(page.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();
  await expect(page.locator("#flyer-title")).toBeVisible();
});
