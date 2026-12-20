import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

test("HTML script boundaries cannot be created by public JSON-LD values", () => {
  const { serializeJsonLd } = loadTypeScriptModule("src/lib/jsonLd.ts");
  const post = { description: "공고 </script> <b>이름</b>\u2028\u2029 & \"특징\"" };
  const serialized = serializeJsonLd(post);
  assert.doesNotMatch(serialized, /[<\u2028\u2029]/);
  assert.deepEqual(JSON.parse(serialized), post);
});

test("shelter and region pages serialize external data before embedding JSON-LD", () => {
  for (const route of ["[detail]", "region", "region/[sido]", "region/[sido]/[sigungu]"]) {
    const source = readFileSync("src/app/(route)/abandonment/" + route + "/page.tsx", "utf8");
    assert.match(source, /__html: serializeJsonLd\(/);
    assert.doesNotMatch(source, /__html: JSON\.stringify\(/);
  }
});

test("search radius legend gives guidance without claiming a detection probability", () => {
  const source = readFileSync("src/app/_components/lost/SearchRadiusMap.tsx", "utf8");
  assert.doesNotMatch(source, /가장 확률 높음|대부분.*150m/);
  assert.match(source, /추정 범위/);
  const { STAGE_LABEL } = loadTypeScriptModule("src/lib/searchRadius.ts");
  assert.match(STAGE_LABEL.GOLDEN, /지자체.*동물보호센터/);
  assert.doesNotMatch(Object.values(STAGE_LABEL).join(" "), /더 효과적|반경부터/);
});
