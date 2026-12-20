import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const scheduled = {
  GITHUB_ACTIONS: "true",
  GITHUB_EVENT_NAME: "schedule",
  GITHUB_REF: "refs/heads/main",
  VERCEL_ENV: "production",
};

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "fmp-indexnow-"));
  const state = join(dir, "state.json");
  const calls = [];
  const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const fake = { happenDt: day, noticeClosed: false };
  const api = {
    status: 200,
    accepted: 200,
    contents: [
      { ...fake, desertionNo: "example-new" },
      { ...fake, desertionNo: "example-new" },
      { ...fake, desertionNo: "example-closed", noticeClosed: true },
      { ...fake, desertionNo: "example-unknown", noticeClosed: null },
      { ...fake, desertionNo: "example-old", happenDt: "20000101" },
    ],
  };
  const server = createServer(async (req, res) => {
    if (req.method === "POST") {
      let text = "";
      for await (const data of req) text += data;
      calls.push(JSON.parse(text).urlList.map((url) => new URL(url).pathname));
      res.writeHead(api.accepted).end("private-response-marker");
    } else {
      res.writeHead(api.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: { contents: api.contents, hasNextPage: false } }));
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(async () => {
    await new Promise((ok) => server.close(ok));
    await rm(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + server.address().port;
  async function invoke(extra = {}, args = ["--since=2", "--state=" + state]) {
    const result = await run(process.execPath, ["scripts/indexnow.mjs", ...args], {
      env: { ...scheduled, NEXT_PUBLIC_API_BASE_URL: base, INDEXNOW_ENDPOINT: base + "/submit", ...extra },
      timeout: 10000,
    }).catch(({ code, stdout }) => ({ code, stdout }));
    assert.doesNotMatch(result.stdout, /key=|private-response-marker|example-new|https?:\/\//);
    return result.code ?? 0;
  }
  return { api, calls, invoke };
}

test("Vercel Git owns deployment and the production hook checks bot, state and main SHA", async () => {
  const yaml = await readFile(".github/workflows/deploy.yml", "utf8");
  assert.doesNotMatch(yaml, /vercel (build|pull|deploy)|VERCEL_TOKEN|push:|pull_request:|workflow_dispatch:/);
  for (const value of [
    "deployment_status:", "deployment_status.state == 'success'",
    "deployment.environment == 'Production'", "deployment.creator.login == 'vercel[bot]'",
    "deployment_status.creator.login == 'vercel[bot]'", "ref: main", "git rev-parse HEAD",
    "steps.verify.outputs.current == 'true'", "--core-only",
  ]) assert.ok(yaml.includes(value), value);
});

test("maintenance workflow retains the cache and defaults manual runs to dry runs", async () => {
  const yaml = await readFile(".github/workflows/indexnow.yml", "utf8");
  assert.match(yaml, /20 \*\/6 \* \* \*/);
  assert.match(yaml, /dry_run:[\s\S]*?default: true/);
  assert.match(yaml, /refs\/heads\/main/);
  assert.match(yaml, /restore-keys: indexnow-state-/);
  assert.doesNotMatch(yaml, /--since=\$\{\{/);
});

test("only fresh OPEN notices are submitted, accepted URLs are skipped on the next run", async (t) => {
  const { api, calls, invoke } = await fixture(t);
  assert.equal(await invoke(), 0);
  assert.equal(await invoke(), 0);
  api.contents.push({ ...api.contents[0], desertionNo: "example-second" });
  api.accepted = 202;
  assert.equal(await invoke({ GITHUB_EVENT_NAME: "workflow_dispatch" }), 0);
  assert.equal(await invoke(), 0);
  assert.deepEqual(calls, [["/abandonment/example-new"], ["/abandonment/example-second"]]);
});

test("preview, non-main, push, unverified deployment and dry runs never submit", async (t) => {
  const { calls, invoke } = await fixture(t);
  for (const extra of [
    { VERCEL_ENV: "preview" }, { GITHUB_EVENT_NAME: "push" },
    { GITHUB_REF: "refs/heads/feature" }, { GITHUB_EVENT_NAME: "deployment_status" },
  ]) assert.equal(await invoke(extra), 0);
  assert.equal(await invoke({}, ["--dry-run"]), 0);
  assert.equal(calls.length, 0);
  assert.equal(await invoke({
    GITHUB_EVENT_NAME: "deployment_status", GITHUB_REF: "", FMP_MAIN_DEPLOYMENT_VERIFIED: "true",
  }, ["--core-only"]), 0);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes("/guide") && calls[0].includes("/flyer"));
  assert.ok(!calls[0].some((path) => path.includes("example-") || path.startsWith("/notice/")));
});

test("unavailable list, invalid payload and rejected batches fail without poisoning the cache", async (t) => {
  const { api, calls, invoke } = await fixture(t);
  api.status = 404;
  assert.equal(await invoke(), 1);
  api.status = 200;
  const original = api.contents;
  api.contents = null;
  assert.equal(await invoke(), 1);
  api.contents = [];
  assert.equal(await invoke(), 0);
  assert.equal(calls.length, 0);
  api.contents = original;
  api.accepted = 422;
  assert.equal(await invoke(), 1);
  api.accepted = 200;
  assert.equal(await invoke(), 0);
  assert.equal(calls.length, 2);
});

test("production notification sends the five canonical guides and no redirects or registration form", async (t) => {
  const { calls, invoke } = await fixture(t);
  const deploy = { GITHUB_EVENT_NAME: "deployment_status", FMP_MAIN_DEPLOYMENT_VERIFIED: "true" };
  assert.equal(await invoke(deploy, ["--core-only"]), 0);
  const paths = ["/", "/guide", "/faq", "/flyer", "/lost", "/abandonment", "/abandonment/region",
    "/guide/dog-walk-safety", "/guide/lost-dog", "/guide/cat-escape-prevention",
    "/guide/found-animal", "/guide/shelter-adoption"];
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].sort(), paths.sort());
  for (const path of ["/posts", "/posts/old", "/register", "/%72egister", "/profile", "/guide/missing"]) {
    assert.equal(await invoke({}, ["--url=https://findmypet.platformholder.site" + path]), 0);
  }
  assert.equal(calls.length, 1);
});
