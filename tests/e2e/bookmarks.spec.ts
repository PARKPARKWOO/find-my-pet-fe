import { expect, test, type Page } from "@playwright/test";
import { APP_ORIGIN, FIXTURE_ORIGIN } from "./origins";

const id = "e2e-lost-searching-dog";
const path = "/lost/" + id;
const headers = {
  "access-control-allow-origin": APP_ORIGIN,
  "access-control-allow-credentials": "true",
  "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type",
};

test.beforeEach(({ baseURL }) => {
  test.skip(baseURL !== APP_ORIGIN || new URL(APP_ORIGIN).hostname !== "127.0.0.1", "local fixtures only");
});

async function mock(page: Page, options: { found?: boolean; seen?: boolean; title?: string; pending?: Promise<void>; mine?: boolean; many?: number } = {}) {
  const post = {
    id, title: options.title ?? "즐겨찾기 테스트 글", description: "공원에서 실종",
    missingAnimalStatus: options.found ? "FOUND" : options.seen ? "SEEN" : "SEARCHING",
    place: "공원", time: "2020-05-01T09:10:11", author: "테스트 작성자", imageUrls: [],
    gratuity: 0, phoneNum: "", openChatUrl: null, isMine: false,
  };
  const state = {
    saved: !!options.found, reads: 0, writes: [] as string[], fail: false,
    statuses: [] as string[], failStatus: false, failMine: false, slowStatus: Promise.resolve(),
  };
  const rows = Array.from({ length: options.many ?? 0 }, (_, i) => ({ ...post, id: `e2e-saved-${i + 1}`, title: `저장한 글 ${i + 1}` }));
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === APP_ORIGIN) return route.continue();
    if (url.origin !== FIXTURE_ORIGIN) return route.abort();
    if (req.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
    const broken = () => route.fulfill({ status: 500, headers, json: { success: false } });
    const bookmark = url.pathname.match(/\/post\/([^/]+)\/bookmark$/);
    if (bookmark) {
      // A broken answer can still mean that the server applied the change.
      state.writes.push(req.method());
      state.saved = req.method() === "POST";
      const row = rows.findIndex(item => item.id === bookmark[1]);
      if (row >= 0) rows.splice(row, 1);
      return state.fail ? broken() : ok(null);
    }
    switch (url.pathname.slice("/api/v1".length)) {
      case "/user/me":
        return ok({ email: "member@example.invalid", name: "회원", role: "ROLE_USER" });
      case "/post/" + id:
        return ok(post);
      case "/posts/mine":
        if (state.failMine) return broken();
        return ok(options.mine ? [{ ...post, thumbnail: "" }] : []);
      case "/post/renewal-status":
        if (state.failStatus) return broken();
        post.missingAnimalStatus = url.searchParams.get("missingAnimalStatus")!;
        state.statuses.push(post.missingAnimalStatus);
        await state.slowStatus;
        return ok(null);
      case "/me/bookmarks":
        state.reads++;
        await options.pending;
        return ok(options.many ? rows : state.saved ? [post] : []);
      default:
        return route.continue();
    }
  });
  return state;
}

test("조회 전 토글을 잠그고 연타와 불명확한 응답 뒤 재전송을 막는다", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const state = await mock(page, { pending });
  await page.goto(path);
  const add = page.getByRole("button", { name: "즐겨찾기", exact: true });
  await expect.poll(() => state.reads).toBeGreaterThan(0);
  await expect(add).toBeDisabled();
  release();
  await expect(add).toBeEnabled();
  await add.evaluate(el => { if (el instanceof HTMLButtonElement) { el.click(); el.click(); } });
  const remove = page.getByRole("button", { name: "즐겨찾기 해제" });
  await expect(remove).toBeEnabled();
  expect(state.writes).toEqual(["POST"]);
  state.fail = true;
  await remove.click();
  await expect(page.getByText(/즐겨찾기 변경 결과를 확인하지 못했어요/)).toBeVisible();
  await page.getByRole("button", { name: "다시 확인", exact: true }).click();
  await expect(add).toBeEnabled();
  expect(state.writes).toEqual(["POST", "DELETE"]);
});

test("마이페이지에서 완료된 글을 해제하고 상세에서 다시 추가할 수 없다", async ({ page }) => {
  const state = await mock(page, { found: true });
  await page.goto("/profile");
  const list = page.getByRole("region", { name: "즐겨찾기" });
  await expect(list.getByRole("link", { name: /완료.*즐겨찾기 테스트 글/ })).toHaveAttribute("href", path);
  await list.getByRole("button", { name: /즐겨찾기 해제/ }).click();
  await expect(list.getByText("즐겨찾기한 글이 없어요.")).toBeVisible();
  await expect(list.getByRole("status")).toHaveText(/즐겨찾기 테스트 글.*해제했어요/);
  await expect(list.getByRole("heading", { name: "즐겨찾기" })).toBeFocused();
  await page.goto(path, { waitUntil: "commit" });
  const saved = page.waitForResponse(response => response.url().endsWith("/me/bookmarks") && response.request().method() === "GET");
  await expect(page.getByText("가족을 만나 완료된 게시물이에요.")).toBeVisible();
  await saved;
  // The button is hidden while the list loads, so look only after the page has used the answer.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.getByRole("button", { name: /즐겨찾기/ })).toHaveCount(0);
  expect(state.writes).toEqual(["DELETE"]);
});

test("긴 목록의 아래쪽 글을 해제해도 보던 자리에 머문다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await mock(page, { many: 14 });
  await page.goto("/profile");
  const list = page.getByRole("region", { name: "즐겨찾기" });
  const next = list.getByRole("listitem").filter({ hasText: "저장한 글 13" });
  const heading = list.getByRole("heading", { name: "즐겨찾기" });
  await next.scrollIntoViewIfNeeded();
  await expect(heading).not.toBeInViewport();
  await list.getByRole("button", { name: "저장한 글 12 즐겨찾기 해제" }).click();
  await expect(list.getByRole("status")).toHaveText(/저장한 글 12.*해제했어요/);
  await expect(list.getByRole("listitem")).toHaveCount(13);
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport();
  await expect(heading).not.toBeInViewport();
});

test("해제한 자리로 올라온 다음 글은 두 번째 누름에 해제되지 않는다", async ({ page }) => {
  const state = await mock(page, { many: 3 });
  await page.goto("/profile");
  const list = page.getByRole("region", { name: "즐겨찾기" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  // The second click of a double-click arrives as soon as the next row has moved up.
  await list.getByRole("list").evaluate(ul => {
    const box = ul.querySelector("button")!.getBoundingClientRect();
    const again = () => (document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) as HTMLElement).click();
    new MutationObserver((_, observer) => { observer.disconnect(); again(); }).observe(ul, { childList: true });
  });
  await list.getByRole("button", { name: "저장한 글 1 즐겨찾기 해제" }).click();
  const next = list.getByRole("button", { name: "저장한 글 2 즐겨찾기 해제" });
  await expect(next).toBeEnabled();
  expect(state.writes).toEqual(["DELETE"]);
  await expect(list.getByRole("listitem")).toHaveCount(2);
});

test("다음 해제가 실패하면 앞선 성공 안내를 되풀이하지 않고 초점을 제목에 둔다", async ({ page }) => {
  const state = await mock(page, { many: 2 });
  await page.goto("/profile");
  const list = page.getByRole("region", { name: "즐겨찾기" });
  const status = list.getByRole("status");
  const heading = list.getByRole("heading", { name: "즐겨찾기" });
  await list.getByRole("button", { name: "저장한 글 1 즐겨찾기 해제" }).click();
  await expect(status).toHaveText(/저장한 글 1 .*해제했어요/);
  state.fail = true;
  await list.getByRole("button", { name: "저장한 글 2 즐겨찾기 해제" }).click();
  await expect(list.getByRole("alert")).toBeVisible();
  await expect(status).toBeEmpty();
  await expect(heading).toBeFocused();
  await list.getByRole("button", { name: "다시 확인" }).click();
  await expect(list.getByText("즐겨찾기한 글이 없어요.")).toBeVisible();
  await expect(status).toBeEmpty();
  await expect(heading).toBeFocused();
});

test("상태를 바꾸지 못하면 알리고 목록은 그대로 둔다", async ({ page }) => {
  const state = await mock(page, { mine: true });
  state.failStatus = true;
  await page.goto("/profile");
  await page.getByRole("button", { name: "상태 변경" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "변경", exact: true }).click();
  await expect(page.getByText("상태가 바뀌었는지 확인하지 못했어요.").first()).toBeVisible();
  await page.getByRole("button", { name: "상태 변경" }).click();
  await expect(page.getByRole("dialog").getByText(/완료 상태로 변경/)).toBeVisible();
});

test("완료로 바꾼 글을 새로고침 없이 다시 실종 상태로 되돌린다", async ({ page }) => {
  const state = await mock(page, { mine: true });
  await page.goto("/profile");
  await expect(page.getByRole("button", { name: "상태 변경" })).toBeVisible();
  state.failMine = true; // The confirmed change must not depend on another read.
  const change = async (question: RegExp) => {
    await page.getByRole("button", { name: "상태 변경" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(question)).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(question); // Read aloud before Enter can apply it.
    await expect(dialog.getByRole("button", { name: "변경", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
  };
  await change(/완료 상태로 변경/);
  await expect.poll(() => state.statuses).toEqual(["FOUND"]);
  await expect(page.getByText("완료 상태로 바꿨어요.").first()).toBeVisible();
  await change(/실종 상태로 변경/);
  await expect.poll(() => state.statuses).toEqual(["FOUND", "SEARCHING"]);
});

test("목격 글도 바로 완료로 바꿀 수 있다", async ({ page }) => {
  const state = await mock(page, { mine: true, seen: true });
  await page.goto("/profile");
  await page.getByRole("button", { name: "상태 변경" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/완료 상태로 변경/)).toBeVisible();
  await dialog.getByRole("button", { name: "변경", exact: true }).click();
  await expect.poll(() => state.statuses).toEqual(["FOUND"]);
});

test("늦은 응답이 열려 있는 상태 변경 창의 질문을 뒤집지 않는다", async ({ page }) => {
  const state = await mock(page, { mine: true });
  let answer = () => {};
  state.slowStatus = new Promise<void>(resolve => { answer = resolve; });
  await page.goto("/profile");
  const open = page.getByRole("button", { name: "상태 변경" });
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "변경", exact: true });
  await open.click();
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(dialog.getByText(/완료 상태로 변경/)).toBeVisible();
  answer();
  await expect(page.getByText("수정 완료").first()).toBeVisible();
  await expect(dialog.getByText(/완료 상태로 변경/)).toBeVisible();
  await confirm.click();
  await expect.poll(() => state.statuses).toEqual(["FOUND", "FOUND"]);
});

test("제목이 길어도 상태 변경 버튼이 카드 밖으로 밀려나지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const title = "동네 공원에서 잃어버린 강아지를 찾습니다 ".repeat(5) + "A".repeat(60);
  await mock(page, { mine: true, title });
  await page.goto("/profile");
  const change = page.getByRole("button", { name: "상태 변경" });
  await expect(change).toBeVisible();
  const [button, card] = await change.evaluate(el => {
    let card = el.parentElement!;
    while (!card.querySelector("a")) card = card.parentElement!;
    return [el, card].map(node => { const { right, bottom } = node.getBoundingClientRect(); return { right, bottom }; });
  });
  expect(button.bottom).toBeLessThanOrEqual(card.bottom);
  expect(button.right).toBeLessThanOrEqual(card.right);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
