import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const load = (file, deps) => loadTypeScriptModule("src/" + file + ".ts", deps);
const { default: collect } = load("lib/publicSitemap", {
  "next/cache": { unstable_cache: (read) => read },
  "@/app/constant/api": { BASE_URL: "https://fixture.invalid" },
  "@/lib/parseGuide": { getAllGuides: () => [] },
  "@/lib/regionLinks": load("lib/regionLinks"),
  "@/lib/shelterId": load("lib/shelterId"),
  "@/lib/abandonment": load("lib/abandonment"),
});

function mockSources(t, failure) {
  t.mock.method(globalThis, "fetch", async (input, init) => {
    assert.equal(init.cache, "no-store");
    const u = new URL(input);
    const n = Number(u.searchParams.get("pageNo"));
    if (failure === u.pathname || failure === n) return new Response("", { status: 503 });
    let data = { contents: [], hasNextPage: false };
    if (u.pathname.endsWith("/sido")) data = [{ orgCd: "11", orgdownNm: "서울" }];
    if (u.pathname.endsWith("/sigungu")) data = [];
    if (u.pathname === "/abandoned-animals") {
      if (failure === "invalid") data = { contents: [] };
      else if (failure === "short") data = { contents: [], totalCount: 2, hasNextPage: false };
      else if (failure !== "empty") data = {
        contents: [{ desertionNo: String(n), noticeClosed: false }],
        hasNextPage: n < 3, totalCount: 3,
      };
    }
    return Response.json({ success: true, data });
  });
}

for (const fail of [1, 2, "/posts", "/abandoned-animals/sido", "/abandoned-animals/sigungu", "invalid", "short"]) {
  test("sitemap rejects an incomplete source: " + fail, async t => {
    mockSources(t, fail);
    await assert.rejects(collect());
  });
}
for (const mode of ["empty", "complete"]) {
  test("sitemap accepts " + mode + " results and ignores surplus speculative pages", async t => {
    mockSources(t, mode === "complete" ? 4 : mode);
    const entries = await collect();
    const notices = entries.filter(x => /\/abandonment\/\d+$/.test(x.url));
    assert.equal(notices.length, mode === "complete" ? 3 : 0);
    assert.ok(entries.some(x => x.url.endsWith("/flyer")));
  });
}
