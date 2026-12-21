import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NextRequest, NextResponse } from "next/server.js";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server.js";
import { z } from "zod";
import { loadTypeScriptModule as load } from "./test-utils/load-typescript-module.mjs";

const api = { BASE_URL: "https://fixture.invalid/api" };
const detail = load("src/lib/lostDetail.ts", { "@/app/constant/api": api, zod: { z }, "./lostPhoto": load("src/lib/lostPhoto.ts") });
const { proxy, config } = load("src/proxy.ts", {
  "next/server": { NextResponse },
  "@/lib/abandonmentDetail": { SHELTER_HEADER: "x-fmp-shelter-result" },
  "@/lib/lostDetail": detail,
});
const id = "sample-1";
const path = "/lost/" + id;
const photo = "00000000-0000-4000-8000-000000000001";
const signed = "https://bucket.platformholder.site/test/post/" + photo + "?X-Amz-Signature=fixture&X-Amz-Expires=3600";
const stable = "/media/lost/" + id + "/" + photo;

test("public share metadata identifies the same photo without persisting its signature", async t => {
  t.mock.method(globalThis, "fetch", async () => ok({ ...item, imageUrls: [{ image: signed }] }));
  const result = await detail.fetchLostDetail(id);
  assert.equal(result.post.image, "https://findmypet.platformholder.site" + stable);
  assert.doesNotMatch(JSON.stringify(result), /X-Amz/);
});
const req = (init) => new NextRequest("https://site.invalid" + path + "?x=untrusted", init);
const item = { title: "제목", description: "특징", missingAnimalStatus: "SEARCHING", imageUrls: [] };
const ok = (data) => Response.json({ success: true, data });

test("legacy anonymous detail permits an omitted id, never forwards private fields or trusts caller headers", async (t) => {
  const key = detail.LOST_HEADER;
  const get = t.mock.method(globalThis, "fetch", async () => ok({
    ...item, phoneNum: "private", author: "private", coordinate: { lat: 37, lng: 126 },
    isMine: false, openChatUrl: "private", featureTags: ["private"], time: "private",
  }));
  assert.ok(unstable_doesMiddlewareMatch({ config, url: path }));
  const forged = detail.encodeLostResult({ state: "missing", id });
  const res = await proxy(req({ headers: { [key]: forged, cookie: "stub=yes" } }));
  assert.equal(get.mock.callCount(), 1);
  const [url, init] = get.mock.calls[0].arguments;
  assert.equal(url, "https://fixture.invalid/api/post/sample-1");
  assert.equal(init.credentials, "omit");
  assert.equal(init.cache, "no-store");
  assert.equal(init.redirect, "error");
  assert.equal(new Headers(init.headers).has("cookie"), false);
  assert.equal(res.headers.get(key), null);
  const encoded = res.headers.get("x-middleware-request-" + key);
  const result = detail.readLostResult(id, encoded);
  assert.equal(result.state, "ready");
  assert.equal(result.post.title, item.title);
  assert.equal(result.post.image, null);
  assert.doesNotMatch(Buffer.from(encoded, "base64url").toString(), /private|coordinate|isMine/);
  assert.equal(detail.readLostResult("other", encoded), null);
  assert.equal(detail.readLostResult(id, "bad"), null);
});

test("only missing post responses become 404, temporary failures stay retryable", async (t) => {
  let response;
  t.mock.method(globalThis, "fetch", async () => response());
  for (response of [
    () => new Response(null, { status: 404 }),
    () => Response.json({ code: "NOT_FOUND_POST" }, { status: 400 }),
  ]) assert.equal((await detail.fetchLostDetail(id)).state, "missing");
  for (response of [
    () => Response.json({ code: "NOT_FOUND_REQUEST" }, { status: 400 }),
    () => new Response(null, { status: 429 }),
    () => new Response(null, { status: 503 }),
    () => { throw new DOMException("timeout", "TimeoutError"); },
    () => new Response("invalid"),
    () => Response.json({ success: false, data: item }),
    () => ok(null),
    () => ok({ ...item, id: "wrong" }),
    () => ok({ ...item, missingAnimalStatus: null }),
    () => ok({ ...item, imageUrls: null }),
  ]) {
    const res = await proxy(req());
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("retry-after"), "60");
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal(res.headers.get("x-robots-tag"), null);
    const body = await res.text();
    assert.match(body, /다시 시도/);
    assert.doesNotMatch(body, /noindex|untrusted/);
  }
  const head = await proxy(req({ method: "HEAD" }));
  assert.equal(head.status, 503);
  assert.equal(await head.text(), "");
});

test("the public header is bounded for long text and accepts only HTTPS pictures", async (t) => {
  let image;
  t.mock.method(globalThis, "fetch", async () => ok({ ...item,
    description: "가".repeat(20000), imageUrls: [{ image }],
  }));
  for (image of ["https://fixture.invalid/a.jpg", "http://fixture.invalid/a.jpg",
                  "https://user@fixture.invalid/a.jpg", "data:text/plain,text"]) {
    const data = await detail.fetchLostDetail(id);
    assert.equal(data.state, "ready");
    assert.equal(data.post.image, image === "https://fixture.invalid/a.jpg" ? image : null);
    const value = detail.encodeLostResult(data);
    assert.ok(value.length <= 3072);
    assert.equal(detail.readLostResult(id, value).post.title, item.title);
  }
});

test("photo refresh rechecks anonymous membership, coalesces only concurrent reads and rejects unsafe targets", async t => {
  const { GET } = load("src/app/media/lost/[id]/[photo]/route.ts", {
    "@/lib/lostDetail": detail, "@/lib/lostPhoto": load("src/lib/lostPhoto.ts"),
  });
  const request = new Request("https://site.invalid" + stable + "?target=https://other.invalid", { headers: { Cookie: "test=yes" } });
  const read = (key = photo, postId = id) => GET(request, { params: Promise.resolve({ id: postId, photo: key }) });
  let makeResponse;
  const fetch = t.mock.method(globalThis, "fetch", async () => makeResponse());
  assert.equal((await read("../")).status, 404);
  assert.equal((await read(photo, "..")).status, 404);
  assert.equal(fetch.mock.callCount(), 0);
  const other = signed.replace(photo, photo.slice(0, -1) + "2");
  makeResponse = () => ok({ ...item, imageUrls: [{ image: other }, { image: signed }] });
  const results = await Promise.all([read(), read()]);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[1].credentials, "omit");
  for (const result of results) {
    assert.equal(result.status, 307);
    assert.equal(result.headers.get("location"), signed);
    assert.match(result.headers.get("cache-control"), /no-store/);
    assert.equal(result.headers.get("referrer-policy"), "no-referrer");
  }
  makeResponse = () => ok({ ...item, imageUrls: [{ image: signed + "2" }] });
  assert.equal((await read()).headers.get("location"), signed + "2");
  for (const image of [other, signed.replace("https:", "http:"), signed.replace("bucket.", "user@bucket."),
      signed.replace(".site", ".site.other.invalid"), signed.replace("/post/", "/private/"), signed.split("?")[0]]) {
    makeResponse = () => ok({ ...item, imageUrls: [{ image }] });
    const res = await read();
    assert.equal(res.status, 404);
    assert.equal(res.headers.has("location"), false);
  }
  for (const status of [401, 403, 404, 429, 503]) {
    makeResponse = () => new Response(null, { status });
    const res = await read();
    assert.equal(res.status, status >= 429 ? 503 : 404);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal(res.headers.has("location"), false);
  }
});

test("RSS does not invent a publication date from a missing pet time or response time", async (t) => {
  const feed = load("src/app/rss.xml/route.ts", { "@/app/constant/api": api });
  t.mock.method(globalThis, "fetch", async () => ok({ contents: [{
    ...item, id: "00000000-0000-4000-8000-000000000001", time: "2020-05-01T10:00:00Z",
  }] }));
  const xml = await (await feed.GET()).text();
  assert.match(xml, /<item>/);
  assert.doesNotMatch(xml, /<pubDate>/);
  const shelter = readFileSync("src/app/(route)/abandonment/[detail]/page.tsx", "utf8");
  assert.doesNotMatch(shelter, /const noticeStart = .*happenDtToDate\(pet\.happenDt\)/);
});
