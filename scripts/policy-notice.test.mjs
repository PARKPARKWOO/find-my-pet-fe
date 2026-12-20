import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const read = (file) => readFileSync("src/app/" + file, "utf8");
const route = "/notice/fmp-policy";
const preview = (file) => read("notice/fmp-policy/" + file);

test("notice is discoverable without JS and retains both current policies", () => {
  assert.ok(read("layout.tsx").includes('href="' + route + '"'));
  const page = preview("page.tsx");
  for (const path of ["/privacy", "/terms", route + "/privacy", route + "/terms", "/privacy#officer"]) {
    assert.ok(page.includes('href="' + path + '"'), path);
  }
  assert.ok(page.includes("시행 전까지"));
});

test("a full 720 hours remain even if published at the end of the announced day", () => {
  const schedule = preview("Schedule.tsx");
  const date = (field) => schedule.match(new RegExp(field + ' = "([0-9-]+)"'))[1];
  const time = (day) => Date.parse(day + "T00:00:00+09:00");
  assert.ok(time(date("EFFECTIVE_DAY")) - time(date("NOTICE_DAY")) >= 31 * 86400000);
  assert.match(schedule, /시행 예정일/);
});

test("previews keep separate canonicals and never turn into effective policies", () => {
  for (const path of ["", "/terms", "/privacy"]) {
    const source = preview((path && path.slice(1) + "/") + "page.tsx");
    assert.ok(source.includes(route + path + '"') || source.includes(route + path + String.fromCharCode(96)));
    assert.ok(source.includes("index: false"));
    assert.ok(source.includes("canonical:"));
    assert.ok(!source.includes("FMP_POLICY_"));
    if (path) assert.ok(source.includes("시행 전 개정안"));
  }
  const privacy = preview("privacy/page.tsx");
  for (const text of ["최대 7일", "확인 즉시", "처리와 결과 통지", "공통 계정", "목격 제보"]) {
    assert.ok(privacy.includes(text), text);
  }
  assert.ok(!privacy.includes("다시 공개될 수 있습니다"));
});
