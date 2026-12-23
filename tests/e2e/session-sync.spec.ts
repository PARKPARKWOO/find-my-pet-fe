import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { APP_ORIGIN, FIXTURE_ORIGIN, productionBuild } from "./origins";

const api = FIXTURE_ORIGIN + "/api/v1";
const owner = { email: "owner@example.invalid", name: "회원 가", role: "ROLE_ADMIN" };
const other = { email: "other@example.invalid", name: "회원 나", role: "ROLE_USER" };
const noEmail = { id: "00000000-0000-4000-8000-000000000201", email: "null", name: "회원 다", role: "ROLE_USER" };
const headers = {
  "access-control-allow-origin": APP_ORIGIN,
  "access-control-allow-credentials": "true",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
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
    slowPost: Promise.resolve(),
    slowCheck: Promise.resolve(),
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
        await session.slowCheck;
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
        await session.slowPost;
        return session.failPost ? deny() : ok(null);
      default:
        return route.continue();
    }
  });
  return session;
}

type Session = Awaited<ReturnType<typeof mockAuth>>;

/** Opens a post that belongs to `owner`. Anyone else is refused when changing it. */
async function openOwnPost(page: Page, session: Session) {
  await page.addInitScript(() => Object.assign(window, { kakao: { maps: { load() {} } } }));
  await page.route(api + "/post/*", route => {
    const method = route.request().method();
    if (method === "DELETE") return route.fulfill({ headers, status: 403, json: { success: false } });
    if (method !== "GET") return route.fallback();
    return route.fulfill({ headers, json: { success: true, data: {
      isMine: session.user === owner, title: "강아지", author: "작성자", phoneNum: "", time: "2020-02-01T10:00:00",
      place: "테스트", gender: "male", gratuity: 0, description: "테스트", openChatUrl: null, imageUrls: [],
      coordinate: { lat: 37.1, lng: 127.2 }, animalType: "DOG", missingAnimalStatus: "SEARCHING", breedId: null,
    } } });
  });
  await page.goto("/lost/e2e-lost-searching-dog");
  await expect(page.getByRole("button", { name: "수정", exact: true })).toBeVisible();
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

test("저장하는 동안 로그인이 끊긴 것으로 보여도 서버가 확인한 저장은 완료로 안내한다", async ({ page, context }) => {
  const session = await mockAuth(context);
  let release = () => {};
  session.slowPost = new Promise<void>(resolve => { release = resolve; });
  await openOwnPost(page, session);
  await page.getByRole("button", { name: "수정", exact: true }).click();
  await page.getByLabel("제목", { exact: true }).fill("새 제목");
  await page.getByRole("button", { name: "수정하기" }).click();
  await expect.poll(() => session.writes).toBe(1);

  // The gateway renews the login with this request. Until its answer arrives, others still use the old cookie.
  session.user = null;
  session.refusals = 1;
  await page.getByRole("button", { name: "알림", exact: true }).click();
  await expect(page.getByText(/작성 중인 내용을 숨겼어요/)).toBeVisible();
  session.user = owner;
  release();
  await expect(page.getByText("수정 완료").first()).toBeVisible();
  await expect(page).not.toHaveURL(/\/edit\//);
  await expect(page.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();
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
  await expect(page.getByText("알림을 불러오지 못했어요.")).toBeVisible();
  await expect(page.getByText("새 알림이 없습니다.")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(title).toBeVisible();
  await expect(title).toHaveValue("이어서 쓸 글");
  await expect(page.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();
});

test("삭제와 전단지 변경이 거절되면 화면을 유지한 채 실패를 알린다", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 667 }); // The notice must be in view next to the last row too.
  const session = await mockAuth(context);
  const flyer = { id: "f1", postId: "p1", lat: 37.1, lng: 127.2, note: "정문 게시판", status: "POSTED", visibility: "PRIVATE", postedAt: "2020-02-01T10:00:00", collectedAt: null };
  const sighting = { id: "s1", lat: 37.1, lng: 127.2, note: "공원 입구", sightedAt: "2020-02-01T10:00:00", reporter: "회원 가", isMine: true };
  const list = <T extends { id: string; note: string }>(item: T) => [1, 2, 3].map(n => ({ ...item, id: "other" + n, note: "다른 곳 " + n })).concat(item);
  const refused: string[] = [];
  let refuse = () => {};
  let unreadable = false;
  await page.route(url => /\/(flyers|flyer\/f1.*|sightings|sighting\/s1)$/.test(url.pathname), async route => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ headers: { ...headers, "access-control-allow-methods": "GET, PATCH, DELETE, OPTIONS" }, status: 204 });
    }
    if (request.method() === "GET") {
      if (unreadable) return route.fulfill({ headers, status: 503, json: { success: false } });
      return route.fulfill({ headers, json: { success: true, data: list(request.url().endsWith("/flyers") ? flyer : sighting) } });
    }
    refused.push(request.method());
    await new Promise<void>(resolve => { refuse = resolve; });
    return route.fulfill({ headers, status: 403, json: { success: false } });
  });
  page.on("dialog", dialog => dialog.accept());
  await openOwnPost(page, session);

  await page.getByRole("button", { name: "삭제", exact: true }).first().click();
  await expect(page.getByText("삭제됐는지 확인하지 못했어요.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/lost\/e2e-lost-searching-dog$/);
  await expect(page.getByText("삭제 완료")).toHaveCount(0);

  const row = page.getByRole("listitem").filter({ hasText: "정문 게시판" });
  const failure = page.getByText("변경 결과를 확인하지 못했어요.");
  for (const act of [
    () => row.getByRole("checkbox").click(),
    () => row.getByRole("button", { name: /비공개/ }).click(),
    () => row.getByRole("button", { name: "삭제", exact: true }).click(),
  ]) {
    const before = refused.length;
    await act();
    await expect.poll(() => refused.length).toBe(before + 1);
    await expect(failure).toHaveCount(0, { timeout: 3_000 }); // A new attempt clears the notice of the previous one.
    refuse();
    await expect(failure.first()).toBeInViewport();
    await expect(row).toBeVisible();
  }
  const sightings = page.locator("#sightings");
  const report = sightings.getByRole("listitem").filter({ hasText: "공원 입구" });
  await report.getByRole("button", { name: "삭제", exact: true }).click();
  await expect.poll(() => refused.length).toBe(4);
  refuse();
  await expect(page.getByText("삭제 결과를 확인하지 못했어요.").first()).toBeInViewport();
  await expect(report).toBeVisible();
  expect(refused).toEqual(["PATCH", "PATCH", "DELETE", "DELETE"]);

  unreadable = true;
  await page.reload();
  await expect(sightings.getByText("목격 제보를 불러오지 못했어요. 새로고침해 주세요.")).toBeVisible();
  await expect(page.getByText("전단지 목록을 불러오지 못했어요. 새로고침해 주세요.")).toBeVisible();
  await expect(page.getByText(/아직 목격 제보가 없습니다|0건|아직 등록된 전단지가 없습니다|0개/)).toHaveCount(0);
});

test("전단지 등록 결과를 모르면 쓴 내용을 두고 목록을 다시 읽어 보여 준다", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"], { origin: APP_ORIGIN });
  await context.setGeolocation({ latitude: 37.1, longitude: 127.2 });
  const session = await mockAuth(context);
  const saved: object[] = [];
  let posts = 0;
  let result = { saves: false, status: 403 };
  let readable = true;
  let answer = () => {};
  await page.route(url => /\/flyers?$/.test(url.pathname), async route => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    if (request.method() === "GET") return route.fulfill(readable ? { headers, json: { success: true, data: saved } } : { headers, status: 503, json: { success: false } });
    posts++;
    if (result.saves) saved.push({ ...request.postDataJSON(), id: "f" + posts, postId: "p1", status: "POSTED", visibility: "PRIVATE", postedAt: "2020-02-01T10:00:00", collectedAt: null });
    await new Promise<void>(resolve => { answer = resolve; });
    return route.fulfill({ headers, status: result.status, json: { success: result.status === 200 } });
  });
  await openOwnPost(page, session);
  const add = page.getByRole("button", { name: /현 위치에 전단지 등록/ });
  const note = page.getByPlaceholder("예: 삼성아파트 101동 1층 게시판");
  const save = page.getByRole("button", { name: "등록", exact: true });
  const unsure = page.getByText("등록됐는지 확인하지 못했어요. 다시 보내기 전에 아래 목록을 확인해 주세요.");
  const send = async (count: number) => {
    await save.click();
    await expect.poll(() => posts).toBe(count);
    await expect(save).toBeDisabled(); // A second tap would register it twice.
    answer();
  };

  await add.click();
  await note.fill("정문 게시판");
  await send(1);
  await expect(unsure).toBeVisible();
  await expect(note).toHaveValue("정문 게시판");
  await expect(page.getByText("아직 등록된 전단지가 없습니다.")).toBeVisible();

  result = { saves: true, status: 200 };
  await send(2);
  await expect(page.getByRole("listitem").filter({ hasText: "정문 게시판" })).toHaveCount(1);
  await expect(note).toHaveCount(0);
  await expect(unsure).toHaveCount(0);

  result = { saves: true, status: 503 }; // Saved, but the answer was lost.
  await add.click();
  await note.fill("후문 게시판");
  await send(3);
  await expect(unsure).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "후문 게시판" })).toHaveCount(1);

  readable = false; // With no list to compare, neither notice may invite a second registration.
  await send(4);
  await expect(page.getByText("전단지 목록을 불러오지 못했어요. 새로고침해 주세요.")).toBeVisible();
  await expect(unsure).toBeVisible();
  await expect(note).toHaveValue("후문 게시판");
});

test("거절된 요청을 확인하다 다른 회원을 찾으면 이전 회원의 알림을 남기지 않는다", async ({ page, context }) => {
  const session = await mockAuth(context);
  let release = () => {};
  let answer = Promise.resolve();
  await page.route(url => url.href.startsWith(api + "/notifications?"), async route => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer;
    const note = { id: "n1", type: "TEST", title: "회원 가의 알림", body: null, link: null, isRead: false, createdAt: "2020-02-01T10:00:00" };
    return route.fulfill({ headers, json: { success: true, data: session.user === owner ? [note] : [] } });
  });
  await openOwnPost(page, session);
  const bell = page.getByRole("button", { name: "알림", exact: true });
  await bell.click();
  await expect(page.getByText("회원 가의 알림")).toBeVisible();
  await page.keyboard.press("Escape");

  session.user = other;
  answer = new Promise<void>(resolve => { release = resolve; });
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(page.getByRole("button", { name: "수정", exact: true })).toHaveCount(0);
  await bell.click();
  await expect(page.getByText("전체 보기")).toBeVisible();
  // Look at once: a retry would also accept a list that empties a few seconds later.
  expect(await page.getByText("회원 가의 알림").count()).toBe(0);
  release();
});

test("로그인이 끝난 뒤 처음 연 수정 화면은 쓰던 글이 있었다고 안내하지 않는다", async ({ page, context }) => {
  const session = await mockAuth(context);
  await openOwnPost(page, session);
  session.user = null;
  session.refusals = 1;
  await page.getByRole("button", { name: "알림", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "수정", exact: true }).click();
  await expect(page).toHaveURL(/\/edit\//);
  await expect(page.getByRole("status").filter({ hasText: "로그인 후 이용" })).toBeVisible();
  await expect(page.getByText(/작성 중인 내용을 숨겼어요/)).toHaveCount(0);
});

test("첫 확인에 답이 없었어도 탭으로 돌아왔을 때 쓰던 전단지 문구를 지우지 않는다", async ({ page, context }) => {
  const session = await mockAuth(context);
  const neighbor = await context.newPage();
  await neighbor.goto("/flyer");
  const headline = page.getByRole("dialog").locator('label:has-text("헤드라인") + input');
  const menu = page.getByRole("button", { name: "내 계정 메뉴", includeHidden: true });
  const write = async () => {
    await page.getByRole("button", { name: "전단지 QR" }).click();
    await headline.fill("직접 쓴 문구");
    session.outage = 0;
  };

  session.outage = 503;
  await openOwnPost(page, session);
  await write();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(menu).toHaveCount(1);
  await expect(headline).toHaveValue("직접 쓴 문구");

  // A login reported by another tab may belong to someone else.
  session.outage = 503;
  await page.reload();
  await write();
  await neighbor.evaluate(() => localStorage.setItem("fmp:session", "check:" + crypto.randomUUID()));
  await expect(menu).toHaveCount(1);
  await expect(headline).toHaveCount(0);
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

test("첫 확인이 늦게 실패해도 그사이 연 로그인 창을 닫지 않는다", async ({ page, context }) => {
  const session = await mockAuth(context);
  let answer = () => {};
  session.slowCheck = new Promise<void>(resolve => { answer = resolve; });
  session.outage = 503;
  await page.goto("/");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  const kakao = page.getByRole("dialog").getByRole("button", { name: /카카오 로그인/ });
  await expect(kakao).toBeVisible();
  answer();
  // The page behind an open window is hidden from assistive technology.
  const unknown = page.getByRole("button", { name: "로그인 확인", exact: true, includeHidden: true });
  await expect(unknown).toHaveCount(1);
  expect(await kakao.isVisible()).toBe(true);

  // Once closed, the same button asks the server instead of opening the window again.
  await page.keyboard.press("Escape");
  await expect(kakao).toHaveCount(0);
  session.outage = 0;
  await unknown.click();
  await expect(page.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();
  await expect(kakao).toHaveCount(0);
});

test("로그아웃을 확인하지 못하면 로그인 상태를 사실대로 보여 주고 다시 로그아웃하게 한다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.failRevoke = true;
  const neighbor = await context.newPage();
  await neighbor.goto("/flyer");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "내 계정 메뉴" });
  const notice = page.getByText("아직 로그인되어 있을 수 있어요. 공용 기기라면 로그인 상태를 확인하고 다시 로그아웃해 주세요.", { exact: true });
  const login = page.getByRole("button", { name: "로그인", exact: true });
  const unknown = page.getByRole("button", { name: "로그인 확인", exact: true });
  const logout = async () => {
    await menu.click();
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  };
  await logout();
  await expect(notice).toBeVisible();
  await expect(menu).toBeVisible();
  await expect(neighbor.getByRole("button", { name: "내 계정 메뉴" })).toBeVisible();

  // The auth server can fail for both requests. Its refusal does not prove that the logout worked.
  session.outage = 403;
  await logout();
  await expect(unknown).toBeVisible();
  await expect(login).toHaveCount(0);
  await expect(neighbor.getByRole("button", { name: "로그인 확인", exact: true })).toBeVisible();
  // Coming back to a tab asks again by itself. During the same failure that proves nothing either.
  const before = session.checks.length;
  await neighbor.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => session.checks.length).toBe(before + 1);
  await expect(neighbor.getByRole("button", { name: "로그인 확인", exact: true })).toBeVisible();
  await unknown.click();
  await expect(login).toBeFocused();
  session.outage = 0;
  await page.reload();
  await expect(menu).toBeVisible();

  // Without any answer the page must not look as if the logout had worked.
  session.outage = 503;
  await logout();
  await expect(unknown).toBeVisible();
  await expect(login).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.reload();
  await expect(unknown).toBeVisible();
  await expect(login).toHaveCount(0);
  // Both labels stay on one line beside the logo on the narrowest phones.
  const header = page.getByRole("navigation", { name: "주 탐색" });
  const right = (await header.getByRole("link", { name: "파인드마이펫" }).boundingBox())!;
  expect((await unknown.boundingBox())!.x).toBeGreaterThan(right.x + right.width);
  expect(await header.getByRole("button", { name: "메뉴", exact: true }).evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  })).toBe(1);

  session.outage = 0;
  session.failRevoke = false;
  let answer = () => {};
  session.slowCheck = new Promise<void>(resolve => { answer = resolve; });
  const asked = session.checks.length;
  await unknown.click();
  const asking = page.getByRole("button", { name: "확인 중…", exact: true });
  await expect(asking).toBeFocused();
  expect(await login.count()).toBe(0);
  await asking.click(); // Must not drop the running check. Its answer can carry renewed cookies.
  answer();
  await expect(menu).toBeVisible();
  expect(session.checks.length).toBe(asked + 1);
  await logout();
  await expect(login).toBeVisible();
  expect(session.revokes).toBe(4);
});

test("다시 로그아웃해 성공하면 앞선 실패 안내를 지운다", async ({ page, context }) => {
  const session = await mockAuth(context);
  session.failRevoke = true;
  await page.goto("/");
  const menu = page.getByRole("button", { name: "내 계정 메뉴" });
  const notice = page.getByText("로그아웃을 확인하지 못했어요.");
  await menu.click();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(notice.first()).toBeVisible();
  session.failRevoke = false;
  await menu.click();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0, { timeout: 3_000 });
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
