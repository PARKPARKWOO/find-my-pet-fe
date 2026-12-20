import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { z } from "zod";
import nextConfig from "../next.config.mjs";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const readSource = (relativePath) =>
  fs.readFileSync(path.join(rootDir, relativePath), "utf8");

const load = (name, dependencies) =>
  loadTypeScriptModule(path.join(rootDir, "src", name + ".ts"), dependencies);
const parser = () =>
  load("lib/parseGuide", {
    "server-only": {},
    "node:fs": { default: fs },
    "node:path": { default: path },
    "gray-matter": { default: matter },
    zod: { z },
    "@/content/contentTypes": load("content/contentTypes"),
  });

test("legacy post routes redirect permanently to their matching guides only", async () => {
  const rules = await nextConfig.redirects();
  assert.deepEqual(
    rules.filter(({ source }) => source.startsWith("/posts")),
    [
      ["/posts", "/guide"],
      ["/posts/dog-missing-guide", "/guide/lost-dog"],
      ["/posts/dog-escape-while-walking", "/guide/dog-walk-safety"],
      ["/posts/cat-escape-reasons-and-solutions", "/guide/cat-escape-prevention"],
    ].map(([source, destination]) => ({ source, destination, permanent: true })),
  );
});

test("guide catalog links match the five reviewed articles", () => {
  const { GUIDE_CATALOG } = load("content/guideCatalog");
  const { getAllGuides, getGuideBySlug } = parser();
  const guides = getAllGuides();
  assert.equal(guides.length, 5);
  assert.deepEqual(
    guides.map(({ slug }) => "/guide/" + slug).sort(),
    GUIDE_CATALOG.map(({ href }) => href).filter((href) => href.startsWith("/guide/")).sort(),
  );
  assert.equal(getGuideBySlug("../not-a-guide"), undefined);
  for (const guide of guides) {
    assert.ok(guide.publishedAt <= guide.updatedAt && guide.updatedAt <= guide.reviewedAt);
    assert.ok(guide.sourceLinks.length > 0);
    assert.ok(guide.content.trim());
    assert.doesNotMatch(guide.content, /119|목격 제보 기능|목격 등록/);
  }
  const { content } = getGuideBySlug("shelter-adoption");
  assert.match(content, /7일 이상/);
  assert.match(content, /10일.*소유자.*알 수 없/);
});

test("guide parsing rejects calendar mistakes, mismatched slugs and non-HTTPS sources", () => {
  const { parseGuideSource } = parser();
  const file = "src/guides/lost-dog.mdx";
  const source = readSource(file);
  assert.throws(() => parseGuideSource(source, "unknown.mdx"), /slug/);
  assert.throws(() => parseGuideSource(source.replace(/reviewedAt:.*/, 'reviewedAt: "2026-02-30"'), file));
  assert.throws(() => parseGuideSource(source.replace("https://", "http://"), file));
});

test("public guidance distinguishes official reports and shows an accessible flyer link", () => {
  const { GUIDE_PRIMARY_ACTIONS, LOST_GUIDE_STEPS } = load("content/lostGuide");
  const { FAQ_ENTRIES, FAQ_GROUPS } = load("content/faq");
  assert.deepEqual(FAQ_GROUPS.flatMap(({ entryIds }) => entryIds), FAQ_ENTRIES.map(({ id }) => id));
  assert.match(GUIDE_PRIMARY_ACTIONS.find(({ href }) => href === "/flyer").label, /가입 없이.*전단지/);
  const text = [...LOST_GUIDE_STEPS.map(({ detail }) => detail), ...FAQ_ENTRIES.map(({ a }) => a)].join("\n");
  assert.match(text, /관할 지자체/);
  assert.match(text, /공식 유실 신고를 대신하지 않습니다/);
  assert.doesNotMatch(text, /119|목격 제보 기능|목격 등록/);
});

test("registration and discovery metadata only describe the live service", () => {
  const register = readSource("src/app/register/layout.tsx");
  assert.doesNotMatch(register, /임시보호|무료 입양/);
  assert.match(register, /index: false, follow: false/);
  assert.doesNotMatch(readSource("public/robots.txt"), /^Disallow:\s*\/register/m);
  const { serializeJsonLd } = load("lib/jsonLd");
  const source = { name: "</script><script>marker</script>\u2028\u2029" };
  const json = serializeJsonLd(source);
  assert.doesNotMatch(json, /<|\u2028|\u2029/);
  assert.deepEqual(JSON.parse(json), source);
});

test("sitemap projects verified notices, public posts and guide modification dates only", async (t) => {
  const guides = parser().getAllGuides();
  const { default: sitemap } = load("lib/publicSitemap", {
    "next/cache": { unstable_cache: (read) => read },
    "@/app/constant/api": { BASE_URL: "https://fixture.invalid" },
    "@/lib/parseGuide": { getAllGuides: () => guides },
    "@/lib/regionLinks": load("lib/regionLinks"),
    "@/lib/shelterId": load("lib/shelterId"),
    "@/lib/abandonment": load("lib/abandonment"),
  });
  const id = "00000000-0000-4000-8000-000000000001";
  const list = (contents) => ({ contents, hasNextPage: false });
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    let data;
    if (url.pathname === "/posts") {
      assert.equal(init.cache, "no-store");
      data = list([{ id }, { id }, { id: "bad/id" }, { id: id.replace(/1$/, "2"), deleted: true }]);
    } else if (url.pathname === "/abandoned-animals/sido") {
      data = [{ orgCd: "11", orgdownNm: "서울" }, { orgCd: null, orgdownNm: "누락" }];
    } else if (url.pathname === "/abandoned-animals/sigungu") {
      data = [
        { orgCd: "12", orgdownNm: "중구", uprCd: "11" },
        { orgCd: "13", orgdownNm: "다른구", uprCd: "22" },
      ];
    } else {
      assert.equal(url.searchParams.get("noticeStatus"), "OPEN");
      data = list([
        { desertionNo: "101", noticeClosed: false },
        { desertionNo: "102", noticeClosed: true },
        { desertionNo: "103", noticeClosed: null },
        { desertionNo: "104", noticeClosed: false, happenDt: "20000101" },
        { desertionNo: "text/..", noticeClosed: false },
        { desertionNo: "region", noticeClosed: false },
        { desertionNo: "test-1", noticeClosed: false },
      ]);
    }
    return Response.json({ success: true, data });
  });
  const entries = await sitemap();
  const urls = entries.map(({ url }) => decodeURIComponent(new URL(url).pathname));
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(urls.filter((path) => path.startsWith("/lost/")), ["/lost/" + id]);
  assert.deepEqual(urls.filter((path) => path.startsWith("/abandonment/")), [
    "/abandonment/region", "/abandonment/region/서울", "/abandonment/region/서울/중구", "/abandonment/101", "/abandonment/test-1",
  ]);
  assert.ok(urls.includes("/flyer"));
  assert.ok(!urls.some((path) => /^\/(posts|register|adoption|profile|notice)(\/|$)/.test(path)));
  const dated = entries.filter(({ lastModified }) => lastModified);
  assert.equal(dated.length, guides.length);
  for (const guide of guides) {
    assert.equal(dated.find(({ url }) => url.endsWith("/guide/" + guide.slug))?.lastModified, guide.updatedAt);
  }
  const ai = load("app/llms.txt/route", {
    "@/content/faq": load("content/faq"),
    "@/content/guideCatalog": load("content/guideCatalog"),
  });
  const aiText = await ai.GET().text();
  for (const guide of guides) assert.ok(aiText.includes("/guide/" + guide.slug + ")"));
  assert.doesNotMatch(aiText, /\/(?:register|posts|adoption|profile|notice)(?:[\/)])/);
});
