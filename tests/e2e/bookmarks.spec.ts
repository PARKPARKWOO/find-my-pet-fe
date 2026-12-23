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

async function mock(page: Page, options: { found?: boolean; pending?: Promise<void>; mine?: boolean } = {}) {
  const post = {
    id, title: "즐겨찾기 테스트 글", description: "공원에서 실종",
    missingAnimalStatus: options.found ? "FOUND" : "SEARCHING",
    place: "공원", time: "2020-05-01T09:10:11", author: "테스트 작성자", imageUrls: [],
    gratuity: 0, phoneNum: "", openChatUrl: null, isMine: false,
  };
  const state = { saved: !!options.found, reads: 0, writes: [] as string[], fail: false, statuses: [] as string[] };
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === APP_ORIGIN) return route.continue();
    if (url.origin !== FIXTURE_ORIGIN) return route.abort();
    if (req.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
    switch (url.pathname.slice("/api/v1".length)) {
      case "/user/me":
        return ok({ email: "member@example.invalid", name: "회원", role: "ROLE_USER" });
      case "/post/" + id:
        return ok(post);
      case "/posts/mine":
        return ok(options.mine ? [{ ...post, thumbnail: "" }] : []);
      case "/post/renewal-status":
        post.missingAnimalStatus = url.searchParams.get("missingAnimalStatus")!;
        state.statuses.push(post.missingAnimalStatus);
        return ok(null);
      case "/me/bookmarks":
        state.reads++;
        await options.pending;
        return ok(state.saved ? [post] : []);
      case "/post/" + id + "/bookmark":
        state.writes.push(req.method());
        state.saved = req.method() === "POST";
        if (state.fail) return route.fulfill({ status: 500, headers, json: { success: false } });
        return ok(null);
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
  await page.goto(path);
  await expect.poll(() => state.reads).toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: /즐겨찾기/ })).toHaveCount(0);
  expect(state.writes).toEqual(["DELETE"]);
});

test("완료로 바꾼 글을 새로고침 없이 다시 실종 상태로 되돌린다", async ({ page }) => {
  const state = await mock(page, { mine: true });
  await page.goto("/profile");
  const change = async (question: RegExp) => {
    await page.getByRole("button", { name: "상태 변경" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(question)).toBeVisible();
    await dialog.getByRole("button", { name: "변경", exact: true }).last().click();
    await expect(dialog).toHaveCount(0);
  };
  await change(/완료 상태로 변경/);
  await expect.poll(() => state.statuses).toEqual(["FOUND"]);
  await change(/실종 상태로 변경/);
  await expect.poll(() => state.statuses).toEqual(["FOUND", "SEARCHING"]);
});
