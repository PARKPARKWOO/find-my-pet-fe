import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NextRequest, NextResponse } from "next/server.js";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server.js";
import { z } from "zod";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

const detail = loadTypeScriptModule("src/lib/abandonmentDetail.ts", {
  "@/app/constant/api": { BASE_URL: "https://fixture.invalid/api" },
  "./shelterId": loadTypeScriptModule("src/lib/shelterId.ts"),
  zod: { z },
});
const { proxy, config } = loadTypeScriptModule("src/proxy.ts", {
  "next/server": { NextResponse },
  "@/lib/abandonmentDetail": detail,
  "@/lib/lostDetail": { LOST_HEADER: "x-fmp-lost-result" },
});
const item = { desertionNo: "sample-1", kindCd: "[개] 믹스견", noticeClosed: false };
const ok = (data) => Response.json({ success: true, data });
const path = "/abandonment/sample-1";
const request = (url = path, init) => new NextRequest("https://site.invalid" + url, init);

test("only a verified absence becomes a missing shelter notice", async (t) => {
  let response;
  const get = () => detail.fetchShelterDetail(item.desertionNo);
  t.mock.method(globalThis, "fetch", async () => response());
  for (response of [
    () => new Response(null, { status: 404 }),
    () => Response.json({ code: "NOT_FOUND_REQUEST" }, { status: 400 }),
  ]) assert.equal((await get()).state, "missing");
  for (response of [
    () => Response.json({ code: "NOT_FOUND_POST" }, { status: 400 }),
    () => new Response(null, { status: 403 }),
    () => new Response(null, { status: 429 }),
    () => new Response(null, { status: 503 }),
    () => { throw new DOMException("timeout", "TimeoutError"); },
    () => new Response("malformed"),
    () => Response.json({ success: false, data: item }),
    () => ok(null),
    () => ok({ ...item, desertionNo: "different" }),
    () => ok({ ...item, noticeClosed: null }),
    () => ok({ ...item, noticeClosed: "false" }),
    () => ok({ ...item, kindCd: 0 }),
    () => ok({ ...item, specialMark: {} }),
  ]) assert.equal((await get()).state, "unavailable");
  response = () => ok(item);
  assert.equal((await get()).state, "ready");
});

test("retryable 503 is uncached and never emits noindex for a visitor or crawler", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  for (const userAgent of ["browser", "Googlebot", "Yeti"]) {
    const r = await proxy(request(path + "?other=hidden-marker", { headers: { "user-agent": userAgent } }));
    assert.equal(r.status, 503);
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.ok(Number(r.headers.get("retry-after")) > 0);
    assert.equal(r.headers.get("x-robots-tag"), null);
    const body = await r.text();
    assert.match(body, /다시 시도/);
    assert.doesNotMatch(body, /noindex|hidden-marker|공고 종료/);
  }
  const head = await proxy(request(path, { method: "HEAD" }));
  assert.equal(head.status, 503);
  assert.equal(await head.text(), "");
});

test("metadata and the page reuse one sanitized public read, ignoring client hints", async (t) => {
  let data = { ...item, privateField: "internal-only", effectiveNoticeEdt: null };
  const fetchMock = t.mock.method(globalThis, "fetch", async () => ok(data));
  const key = detail.SHELTER_HEADER;
  const forged = detail.encodeShelterResult({ state: "missing", id: item.desertionNo });
  for (const noticeClosed of [false, true]) {
    data.noticeClosed = noticeClosed;
    const r = await proxy(request(path + "?_rsc=test", { headers: { [key]: forged, cookie: "stub=yes" } }));
    assert.equal(r.headers.get(key), null);
    const value = r.headers.get("x-middleware-request-" + key);
    const result = detail.readShelterResult(item.desertionNo, value);
    assert.equal(result.state, "ready");
    assert.equal(result.pet.noticeClosed, noticeClosed);
    assert.equal(result.pet.kindCd, item.kindCd);
    assert.equal(result.pet.effectiveNoticeEdt, null);
    assert.equal("privateField" in result.pet, false);
    assert.equal(detail.readShelterResult("wrong-id", value), null);
  }
  assert.equal(fetchMock.mock.callCount(), 2);
  const [url, opts] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "https://fixture.invalid/api/abandoned-animals/sample-1");
  assert.equal(opts.redirect, "error");
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.cache, "no-store");
  assert.ok(opts.signal instanceof AbortSignal);
  assert.equal(new Headers(opts.headers).has("cookie"), false);
  const page = readFileSync("src/app/(route)/abandonment/[detail]/page.tsx", "utf8");
  assert.match(page, /cache\(async/);
  assert.match(page, /closed \? \{ robots: \{ index: false, follow: true/);
  assert.equal(page.match(/index: false/g)?.length, 1);
  assert.match(page, /notFound\(\)/);
  assert.match(page, /serializeJsonLd\(ldJson\)/);
});

test("invalid paths, regional hubs and unrelated routes do not trigger a detail request", async (t) => {
  const op = t.mock.method(globalThis, "fetch", async () => ok(item));
  for (const url of ["/", "/guide", "/abandonment", "/abandonment/region/Seoul", "/lost"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, url }), false);
  }
  assert.equal(unstable_doesMiddlewareMatch({ config, url: path }), true);
  for (const url of ["/abandonment/region", "/abandonment/sido", "/abandonment/sigungu", "/abandonment/a%2Fb", "/abandonment/a%3Fb"]) {
    await proxy(request(url, { headers: { [detail.SHELTER_HEADER]: "untrusted" } }));
  }
  assert.equal(op.mock.callCount(), 0);
  assert.equal(detail.readShelterResult(item.desertionNo, "!"), null);
  const big = { state: "ready", pet: { ...item, specialMark: "가".repeat(4000) } };
  assert.equal(detail.encodeShelterResult(big), null);
});
