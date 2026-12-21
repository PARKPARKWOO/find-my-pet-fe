import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const { parseShelterPage, shelterPagePath } = loadTypeScriptModule("src/lib/pagination.ts");

test("public shelter pagination only accepts positive decimal pages with a safe API offset", () => {
  assert.equal(parseShelterPage(null), 1);
  assert.equal(parseShelterPage("0002"), 2);
  assert.equal(shelterPagePath(1), "/abandonment");
  assert.equal(shelterPagePath(2), "/abandonment?page=2");
  for (const invalid of ["", "-1", "0", "2.3", "2e2", " 2", "0x2", "2147483647", "9007199254740992"]) {
    assert.equal(parseShelterPage(invalid), null, invalid);
  }
});

test("a page-two seed has its own public key, never the home or regional key", () => {
  const feed = loadTypeScriptModule("src/lib/homeFeed.ts", {
    "./lostPhoto": loadTypeScriptModule("src/lib/lostPhoto.ts"),
    "./shelterId": loadTypeScriptModule("src/lib/shelterId.ts"),
  });
  const { validateHomeListSeed } = loadTypeScriptModule("src/lib/homeSeed.ts");
  const seed = feed.toAbandonmentSeed({status: "success", data: { contents: [], totalCount: 30, hasNextPage: false }}, 2);
  const options = { noticeStatus: "OPEN", animalType: "ALL", uprCd: "", orgCd: "", currentPage: 2, pageSize: 20 };
  const expectedRequestKey = feed.getAbandonmentRequestKey(options);
  assert.equal(seed.requestKey, expectedRequestKey);
  for (const patch of [{}, { currentPage: 1 }, { noticeStatus: "CLOSED" }, { uprCd: "11" }]) {
    const currentRequestKey = feed.getAbandonmentRequestKey({ ...options, ...patch });
    const result = validateHomeListSeed(seed, { isCanonicalRequest: true, expectedRequestKey, currentRequestKey });
    assert.equal(result, Object.keys(patch).length ? undefined : seed);
  }
});
