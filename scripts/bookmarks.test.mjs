import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { loadTypeScriptModule as load } from "./test-utils/load-typescript-module.mjs";

const { parseBookmarks, bookmarkAction } = load("src/lib/bookmarks.ts", { zod: { z } });
const saved = { id: "post-1", title: "강아지를 찾습니다", missingAnimalStatus: "SEARCHING" };
const ok = data => ({ success: true, data });

test("bookmark lists preserve order and expose only navigation fields", () => {
  const found = { ...saved, id: "post-2", missingAnimalStatus: "FOUND" };
  assert.deepEqual(parseBookmarks(ok([{ ...found, author: "private", description: "private" }, saved])), [found, saved]);
  assert.deepEqual(parseBookmarks(ok([])), []);
});

test("a malformed or failed lookup does not grant permission to add", () => {
  for (const body of [null, {}, { success: false, data: [] }, ok(null), ok([{}]),
      ok([{ ...saved, id: "../foreign" }]), ok([{ ...saved, missingAnimalStatus: "unknown" }])]) {
    assert.throws(() => parseBookmarks(body));
  }
  assert.equal(bookmarkAction(null, "post-1", "SEARCHING"), null);
  assert.equal(bookmarkAction([], "../foreign", "SEARCHING"), null);
});

test("closed posts permit cleanup only", () => {
  assert.equal(bookmarkAction([], "post-1", "FOUND"), null);
  assert.equal(bookmarkAction([saved], "post-1", "FOUND"), "delete");
  assert.equal(bookmarkAction([saved], "post-1", "SEARCHING"), "delete");
  assert.equal(bookmarkAction([saved], "post-2", "SEEN"), "post");
  assert.equal(bookmarkAction([], "post-1", "SEARCHING"), "post");
});
