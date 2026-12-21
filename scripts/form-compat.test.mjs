import { resolveObjectURL } from "node:buffer";
import assert from "node:assert/strict";
import test from "node:test";
import * as zod from "zod";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const {
  registerFormSchema, editFormSchema, editablePostSchema, parseLocalTime,
  appendImages, removeImage, attachImagePreview, createImageFormData,
} = loadTypeScriptModule(
  new URL("../src/app/_components/lost/lostFormSchema.ts", import.meta.url),
  { zod },
);

const input = {
  title: "테스트", description: "테스트", place: "예시",
  phoneNum: "010" + "0".repeat(8), gender: "female", gratuity: "0", animalType: "CAT",
  lat: 0, lng: 0, time: new Date(2020, 0, 1), missingAnimalStatus: "SEARCHING",
};

test("등록·수정 시 미입력한 사진, 별명, 오픈채팅은 필수 항목이 아니다", () => {
  const { missingAnimalStatus, ...edit } = input;
  assert.deepEqual(registerFormSchema.parse(input), input);
  assert.deepEqual(editFormSchema.parse(edit), edit);
  assert.equal(registerFormSchema.safeParse(edit).success, false);
  assert.equal(registerFormSchema.safeParse({ ...edit, missingAnimalStatus: "SEEN" }).success, true);
});

test("실종·목격 글 등록 및 수정은 번호를 비울 수 있고 입력한 번호만 검증한다", () => {
  for (const schema of [registerFormSchema, editFormSchema]) {
    for (const missingAnimalStatus of ["SEARCHING", "SEEN"]) {
      const values = { ...input, missingAnimalStatus };
      for (const phoneNum of [undefined, "", "  "]) {
        assert.equal(schema.parse({ ...values, phoneNum }).phoneNum, "");
      }
      assert.equal(schema.parse({ ...values, phoneNum: " " + input.phoneNum + " " }).phoneNum, input.phoneNum);
      for (const phoneNum of ["010", "010" + "0".repeat(9), "011" + "0".repeat(8), "invalid", null]) {
        assert.equal(schema.safeParse({ ...values, phoneNum }).success, false);
      }
    }
  }
});

test("수정할 때 빈 번호는 허용하고 소유권 또는 보존할 정보가 누락된 글은 저장하지 않는다", () => {
  const owner = {
    ...input, isMine: true, time: "2020-01-01T16:00:00", gratuity: 50,
    phoneNum: "", openChatUrl: null, breedId: null, coordinate: { lat: 37, lng: 127 },
  };
  assert.equal(editablePostSchema.parse(owner).phoneNum, "");
  for (const invalid of [{ isMine: false }, { phoneNum: undefined }, { openChatUrl: undefined },
    { coordinate: null }, { time: "invalid" }, { breedId: undefined }]) {
    assert.equal(editablePostSchema.safeParse({ ...owner, ...invalid }).success, false);
  }
});

test("실종 시각은 지역 시각으로 읽으며 미래·미입력 시각과 누락된 좌표는 거부한다", () => {
  const time = parseLocalTime("2020-01-02T00:12:34");
  assert.deepEqual(time, new Date(2020, 0, 2, 0, 12, 34));
  assert.equal(parseLocalTime(""), undefined);
  for (const schema of [editFormSchema, registerFormSchema]) {
    for (const bad of [{ time: undefined }, { time: new Date(Date.now() + 60_000) },
      { time: parseLocalTime("invalid") }, { lat: undefined }, { lng: undefined }]) {
      assert.equal(schema.safeParse({ ...input, ...bad }).success, false);
    }
  }
});

test("여러 번 고른 사진과 삭제 결과만 실제 전송하고, 3장을 넘는 추가 요청은 적용하지 않는다", () => {
  const files = ["a", "b", "c", "d"].map((name) => new File([name], name + ".jpg", { type: "image/jpeg" }));
  const sent = (images) => {
    const values = registerFormSchema.parse({ ...input, images });
    return createImageFormData(values.images).getAll("image").map((file) => file.name);
  };
  const first = appendImages(undefined, files.slice(0, 2));
  const three = appendImages(first, [files[2]]);
  assert.deepEqual(sent(three), ["a.jpg", "b.jpg", "c.jpg"]);
  assert.equal(appendImages(three, [files[3]]), null);
  assert.equal(appendImages(first, files.slice(2)), null);
  assert.equal(registerFormSchema.safeParse({ ...input, images: files }).success, false);
  const rest = removeImage(three, 1);
  assert.deepEqual(sent(rest), ["a.jpg", "c.jpg"]);
  assert.deepEqual(sent(appendImages(rest, [files[3]])), ["a.jpg", "c.jpg", "d.jpg"]);
  assert.deepEqual(sent(removeImage(removeImage(rest, 0), 0)), []);
  assert.deepEqual(sent(undefined), []);
});

test("늦게 끝난 이전 미리보기가 삭제한 파일을 복구하거나 전송 대상으로 바꾸지 않는다", async () => {
  const photo = new File(["a"], "a.jpg", { type: "image/jpeg" });
  const first = appendImages(undefined, [photo]);
  const rendered = {};
  const cleanup = attachImagePreview(rendered, first[0]);
  const pending = resolveObjectURL(rendered.src).text();
  const remaining = removeImage(first, 0);
  cleanup();
  assert.equal(await pending, "a");
  assert.equal(resolveObjectURL(rendered.src), undefined);
  assert.deepEqual(createImageFormData(remaining).getAll("image"), []);
});
