import { expect, test, type Page, type Request } from "@playwright/test";
import { APP_ORIGIN, FIXTURE_ORIGIN } from "./origins";

const api = FIXTURE_ORIGIN + "/api/v1";
const id = "00000000-0000-4000-8000-000000000007";
const saved = {
  title: "테스트 강아지",
  description: "귀가 접힌 강아지",
  place: "테스트 공원",
  gender: "male",
  animalType: "DOG",
  time: "2020-05-01T09:10:11",
};
const detail = {
  ...saved,
  coordinate: { lat: 37.1, lng: 127.2 },
  missingAnimalStatus: "SEARCHING",
  gratuity: 10,
  breedId: "00000000-0000-4000-8000-000000000008",
  phoneNum: "010" + "0".repeat(8),
  openChatUrl: "https://open.kakao.com/o/example",
  imageUrls: [],
  author: "테스트 작성자",
};

async function mockPostApi(page: Page, isMine = true) {
  const writes: Request[] = [];
  const headers = {
    "access-control-allow-origin": APP_ORIGIN,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route(api + "/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    if (path === "/api/v1/user/me") {
      return ok({ name: "테스트", email: "fixture@example.invalid", role: "ROLE_USER" });
    }
    if (path === "/api/v1/breeds") return ok([]);
    if (path === "/api/v1/post/" + id && request.method() === "GET") return ok({ ...detail, isMine });
    if (path === "/api/v1/post" && ["POST", "PUT"].includes(request.method())) {
      writes.push(request);
      return ok(null);
    }
    return route.continue();
  });
  return writes;
}

test.beforeEach(async ({ page, baseURL }) => {
  test.skip(baseURL !== APP_ORIGIN || new URL(APP_ORIGIN).hostname !== "127.0.0.1", "local fixtures only");
  await page.route("**/*", route => [APP_ORIGIN, FIXTURE_ORIGIN].includes(new URL(route.request().url()).origin)
    ? route.continue() : route.abort());
  // Only geocode the address. Never load map tiles. The result deliberately differs from the saved pin.
  await page.addInitScript(() => {
    class Geocoder {
      addressSearch(_address: string, done: (rows: { x: string; y: string }[], status: string) => void) {
        done([{ x: "127.5", y: "37.5" }], "OK");
      }
    }
    Object.assign(window, { kakao: { maps: { load() {}, services: { Geocoder, Status: { OK: "OK" } } } } });
  });
});

for (const [status, label] of [["SEARCHING", "실종"], ["SEEN", "목격"]] as const) {
  test(label + " 글은 번호와 오픈채팅 없이 등록할 수 있다", async ({ page }) => {
    const writes = await mockPostApi(page);
    await page.goto("/register");
    const form = page.locator("form").filter({ has: page.getByLabel("제목", { exact: true }) });
    await expect(form.getByRole("button", { name: /품종 선택/ })).toBeVisible();
    const phone = form.getByLabel(/연락처.*선택/);
    await expect(phone).toHaveAccessibleDescription(/누구|공개/);
    await expect(phone).toHaveValue("");
    if (status === "SEEN") await phone.fill("   ");
    await form.getByLabel("제목", { exact: true }).fill(saved.title);
    await form.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "없음", exact: true }).click();
    await form.getByRole("combobox").last().click();
    await page.getByRole("option", { name: label, exact: true }).click();
    await form.getByLabel("실종 시간").fill(saved.time);
    await form.getByRole("radio", { name: "수컷" }).check();
    await form.getByLabel("실종 장소").fill(saved.place);
    await expect(form.getByText(/선택된 좌표: 37\.50000, 127\.50000/)).toBeVisible();
    await form.getByLabel("상세 설명").fill(saved.description);
    if (status === "SEARCHING") {
      await form.locator('input[type="file"]').setInputFiles({
        name: "test.svg", mimeType: "image/svg+xml",
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'),
      });
      await expect(form.getByRole("button", { name: "사진 1 삭제" })).toBeVisible();
    }
    await form.getByRole("button", { name: "등록하기" }).click();
    await expect.poll(() => writes.length).toBe(1);
    const request = writes[0];
    expect(request.method()).toBe("POST");
    expect(request.url()).toBe(api + "/post");
    const body = await new Response(new Uint8Array(request.postDataBuffer()!), {
      headers: { "content-type": request.headers()["content-type"] },
    }).formData();
    expect(body.getAll("phoneNum")).toEqual([""]);
    expect(body.has("openChatUrl")).toBe(false);
    expect(body.getAll("image")).toHaveLength(status === "SEARCHING" ? 1 : 0);
    expect(Object.fromEntries(body)).toMatchObject({
      ...saved, missingAnimalStatus: status, gratuity: "0", lat: "37.5", lng: "127.5",
    });
  });
}

test("작성자는 잘못된 번호를 저장할 수 없고 번호만 지우면 다른 필드는 보존된다", async ({ page }) => {
  const writes = await mockPostApi(page);
  await page.goto("/edit/" + id);
  const phone = page.getByLabel(/연락처.*선택/);
  await expect(phone).toHaveAccessibleDescription(/누구|공개/);
  await expect(phone).toHaveValue(detail.phoneNum);
  await expect(page.getByLabel("오픈채팅 URL")).toHaveValue(detail.openChatUrl);
  await expect(page.getByLabel("실종 시간")).toHaveValue(saved.time);
  const save = page.getByRole("button", { name: "수정하기" });
  await phone.fill("010");
  await save.click();
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  expect(writes).toHaveLength(0);
  await phone.clear();
  await save.click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].method()).toBe("PUT");
  expect(writes[0].url()).toBe(api + "/post");
  const body = writes[0].postDataJSON();
  expect(body).toMatchObject({
    ...saved, ...detail.coordinate, postId: id, phoneNum: "", breedId: detail.breedId,
    missingAnimalStatus: detail.missingAnimalStatus, openChatUrl: detail.openChatUrl,
  });
  expect(Number(body.gratuity)).toBe(detail.gratuity);
  expect(body).not.toHaveProperty("chatURL");
});

test("작성자가 아닌 경우 직접 수정 주소에 접근해도 편집할 수 없다", async ({ page }) => {
  const writes = await mockPostApi(page, false);
  await page.goto("/edit/" + id);
  await expect(page.getByText(/작성자|본인|권한|수정할 수 없/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "수정하기" })).toHaveCount(0);
  await expect(page.locator('input[name="phoneNum"]')).toHaveCount(0);
  expect(writes).toHaveLength(0);
});
