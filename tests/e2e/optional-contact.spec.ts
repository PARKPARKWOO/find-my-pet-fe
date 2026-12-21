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

const testPhoto = {
  name: "test.png", mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
};

async function mockPostApi(page: Page, isMine = true, options?: {
  description?: string;
  write?: (attempt: number) => Promise<{ status: number; json: unknown }>;
}) {
  const writes: Request[] = [];
  const headers = {
    "access-control-allow-origin": APP_ORIGIN,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route(api + "/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (data: unknown) => route.fulfill({ headers, json: { success: true, data } });
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    if (path === "/api/v1/user/me") {
      return ok({ name: "테스트", email: "fixture@example.invalid", role: "ROLE_USER" });
    }
    if (path === "/api/v1/breeds") return ok([]);
    if (path === "/api/v1/post/" + id && request.method() === "GET") {
      return ok({ ...detail, isMine, description: options?.description ?? saved.description });
    }
    if (path === "/api/v1/post" && ["POST", "PUT"].includes(request.method())) {
      writes.push(request);
      if (options?.write) return route.fulfill({ headers, ...await options.write(writes.length) });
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

async function fillRegistration(page: Page, label: "실종" | "목격") {
    await page.goto("/register");
    const form = page.locator("form").filter({ has: page.getByLabel("제목", { exact: true }) });
    await expect(form.getByRole("button", { name: /품종 선택/ })).toBeVisible();
    const phone = form.getByLabel(/연락처.*선택/);
    await expect(phone).toHaveAccessibleDescription(/누구|공개/);
    await expect(phone).toHaveValue("");
    if (label === "목격") await phone.fill("   ");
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
    if (label === "실종") {
      await form.locator('input[type="file"]').setInputFiles(testPhoto);
      await expect(form.getByRole("button", { name: "사진 1 삭제" })).toBeVisible();
    }
    return form;
}

for (const [status, label] of [["SEARCHING", "실종"], ["SEEN", "목격"]] as const) {
  test(label + " 글은 번호와 오픈채팅 없이 등록할 수 있다", async ({ page }) => {
    const writes = await mockPostApi(page);
    const form = await fillRegistration(page, label);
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
    await expect(page).toHaveURL(APP_ORIGIN + "/");
  });
}

test("등록 제한과 불확실한 응답에서 초안과 사진을 지키고 연속 제출을 차단한다", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const writes = await mockPostApi(page, true, {
    async write(attempt) {
      if (attempt === 1) await pending;
      return { status: attempt === 1 ? 503 : 200, json: { success: false, message: "raw-response" } };
    },
  });
  const form = await fillRegistration(page, "실종");
  const description = form.getByLabel("상세 설명");
  const submit = form.getByRole("button", { name: "등록하기" });
  await form.locator('input[type="file"]').setInputFiles({ ...testPhoto, name: "empty.png", buffer: Buffer.alloc(0) });
  await expect(form.getByRole("alert")).toContainText("파일이 비어");
  await expect(submit).toBeDisabled();
  await form.getByRole("button", { name: "추가하지 않고 계속하기" }).click();
  const long = "강".repeat(447);
  await description.fill(long);
  await submit.click();
  await expect(description).toHaveValue(long);
  await expect(description).toHaveAttribute("aria-invalid", "true");
  await expect(description).toHaveAccessibleDescription(/447 \/ 255자/);
  expect(writes).toHaveLength(0);
  const valid = "강".repeat(252) + "\n🐾";
  await description.fill(valid);
  await expect(description).toHaveAccessibleDescription(/255 \/ 255자/);
  await form.evaluate(node => {
    const el = node as HTMLFormElement;
    el.requestSubmit();
    el.requestSubmit();
  });
  await expect(form.getByRole("button", { name: "등록 중…" })).toBeDisabled();
  await expect.poll(() => writes.length).toBe(1);
  release();
  await expect(form.getByRole("alert")).toContainText("서버");
  await expect(form.getByRole("link", { name: "내 작성 목록 확인" })).toHaveAttribute("href", "/profile");
  await expect(form.getByRole("link", { name: "실종 소식 확인" })).toHaveAttribute("target", "_blank");
  await expect(description).toHaveValue(valid);
  await expect(form.getByRole("button", { name: "사진 1 삭제" })).toBeVisible();
  await expect(form).not.toContainText("raw-response");
  expect(writes).toHaveLength(1);
  await submit.click();
  await expect.poll(() => writes.length).toBe(2);
  await expect(form.getByRole("alert")).toContainText("저장 결과");
  await expect(submit).toBeEnabled();
  await expect(page).toHaveURL(APP_ORIGIN + "/register");
  for (const write of writes) {
    const body = await new Response(new Uint8Array(write.postDataBuffer()!), {
      headers: { "content-type": write.headers()["content-type"] },
    }).formData();
    expect(body.get("description")).toBe(valid.replace("\n", "\r\n"));
    expect(body.getAll("image")).toHaveLength(1);
    expect(body.getAll("phoneNum")).toEqual([""]);
  }
});

test("기존 긴 설명을 그대로 둔 채 연락처를 지우고 오류가 나면 수정 화면을 유지한다", async ({ page }) => {
  const description = "가".repeat(447);
  const writes = await mockPostApi(page, true, {
    description,
    write: async () => ({ status: 429, json: { success: false, message: "raw-response" } }),
  });
  await page.goto("/edit/" + id);
  await expect(page.getByLabel("상세 설명")).toHaveAccessibleDescription(/기존 글/);
  await page.getByLabel(/연락처.*선택/).clear();
  await page.getByRole("button", { name: "수정하기" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "잠시 후" })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].postDataJSON()).toMatchObject({ description, phoneNum: "" });
  await expect(page.getByLabel("상세 설명")).toHaveValue(description);
  await expect(page.getByLabel(/연락처.*선택/)).toHaveValue("");
});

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
