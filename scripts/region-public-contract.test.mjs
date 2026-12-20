import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { z } from "zod";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const region = loadTypeScriptModule("src/lib/region.ts", {
  "@/app/constant/api": { BASE_URL: "https://fixture.invalid" },
  "next/cache": { unstable_cache: (fn) => fn },
  zod: { z },
});
const sido = { orgCd: "11", orgdownNm: "서울특별시", uprCd: null };
const area = { orgCd: "22", orgdownNm: "중구", uprCd: "11" };
const empty = { contents: [], totalCount: 0, hasNextPage: false };
const notices = () => region.fetchAbandonedByRegion({ uprCd: "11", orgCd: "22" });
const ok = (data) => ({ success: true, data });

test("only a valid lookup can establish a missing region", async (t) => {
  let body = ok([sido]);
  t.mock.method(globalThis, "fetch", async () => Response.json(body));
  assert.deepEqual(await region.resolveSido(sido.orgdownNm), sido);
  assert.equal(await region.resolveSido("없는 지역"), null);
  body = ok([area, { ...area, orgdownNm: null }, { ...area, orgCd: null }]);
  assert.deepEqual(await region.resolveSigungu("11", "중구"), area);
  assert.equal(region.regionPath("서울특별시", "중구"), "/abandonment/region/" + encodeURIComponent("서울특별시") + "/" + encodeURIComponent("중구"));
  for (body of [ok([]), ok([{}]), ok([{ ...area, uprCd: "33" }]), { data: [area] }, { success: false, data: [area] }]) {
    await assert.rejects(() => region.resolveSigungu("11", "중구"));
  }
});

test("malformed, closed and unavailable notices cannot become an empty district", async (t) => {
  let response = () => Response.json(ok(empty));
  t.mock.method(globalThis, "fetch", async (url) => {
    const query = new URL(url).searchParams;
    assert.equal(query.get("noticeStatus"), "OPEN");
    assert.equal(query.get("uprCd"), "11");
    assert.equal(query.get("orgCd"), "22");
    return response();
  });
  assert.deepEqual(await notices(), empty);
  const item = {
    desertionNo: "001", kindCd: "개", popfile: null, sexCd: null, age: null,
    happenPlace: null, happenDt: null, careNm: "센터", careTel: null, careAddr: null,
    processState: null, noticeClosed: false,
  };
  const page = { contents: [item], totalCount: 1, hasNextPage: false };
  response = () => Response.json(ok(page));
  assert.deepEqual(await notices(), page);
  for (response of [
    () => new Response(null, { status: 503 }),
    () => { throw new Error("offline"); },
    () => Response.json({ success: false, data: empty }),
    () => Response.json(ok({ ...empty, totalCount: 4 })),
    () => Response.json(ok({ ...empty, hasNextPage: true })),
    () => Response.json(ok({ ...page, contents: [{ ...item, noticeClosed: true }] })),
    () => Response.json(ok({ ...page, contents: [{ ...item, desertionNo: ".." }] })),
  ]) await assert.rejects(notices);
});

test("public region pages retry failed lookups and offer useful contacts without notices", () => {
  const read = (file) => readFileSync("src/app/(route)/abandonment/region/" + file, "utf8");
  for (const route of ["page.tsx", "[sido]/page.tsx", "[sido]/[sigungu]/page.tsx"]) {
    const source = read(route);
    assert.match(source, /RegionUnavailable/);
    assert.match(source, /serializeJsonLd\(/);
    assert.doesNotMatch(source, /동물보호관리시스템|매시간|가장 빠릅니다|실종 신고 등록/);
  }
  const district = read("[sido]/[sigungu]/page.tsx");
  assert.match(district, /다른 시군구/);
  assert.match(district, /\/faq#shelter-check/);
  assert.match(district, /www\.animal\.go\.kr/);
  assert.match(read("RegionUnavailable.tsx"), /noStore\(\)/);
  assert.match(read("RegionRetryButton.tsx"), /router\.refresh\(\)/);
});
