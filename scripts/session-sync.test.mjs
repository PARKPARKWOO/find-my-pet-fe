import assert from "node:assert/strict";
import test from "node:test";
import * as zustand from "zustand";
import { loadTypeScriptModule } from "./test-utils/load-typescript-module.mjs";

function makeStore() {
  const { default: store } = loadTypeScriptModule(
    new URL("../src/store/loginStore.ts", import.meta.url), { zustand },
  );
  return store.getState;
}

const owner = { email: "owner@example.invalid", role: "ROLE_USER", name: "테스트" };

test("이메일을 알 수 없는 회원은 로그인해도 이전 초안을 복구하지 않는다", () => {
  for (const email of ["", "null"]) {
    const current = makeStore();
    const unnamed = { ...owner, email };
    current().finishCheck(current().beginCheck(), unnamed);
    assert.equal(current().isLogin, true);
    const revision = current().revision;
    current().expire(current().epoch);
    assert.equal(current().suspended, false);
    current().finishCheck(current().beginCheck(), unnamed);
    assert.notEqual(current().revision, revision);
  }
});

test("첫 검증 중 로그아웃하면 늦은 응답이 로그인 상태를 복구하지 않는다", () => {
  const current = makeStore();
  const first = current().beginCheck();
  current().setLogout();
  current().finishCheck(first, owner);
  assert.equal(current().isLogin, false);
  assert.equal(current().profile, null);
  assert.equal(current().resolved, true);
});

test("번호가 바뀐 요청의 401과 지연된 검증은 새 사용자를 덮지 않는다", () => {
  const current = makeStore();
  current().finishCheck(current().beginCheck(), owner);
  const { epoch, revision } = current();
  const old = current().beginCheck();
  const latest = current().beginCheck();
  const other = { ...owner, email: "other@example.invalid" };
  current().finishCheck(latest, other);
  current().finishCheck(old, owner);
  current().expire(epoch);
  assert.equal(current().isLogin, true);
  assert.deepEqual(current().profile, other);
  assert.notEqual(current().revision, revision);
});

test("만료 후 같은 계정과 권한에서만 작성 화면을 복원하고 명시적 로그아웃은 버린다", () => {
  const current = makeStore();
  current().finishCheck(current().beginCheck(), owner);
  const initial = current().revision;
  current().expire(current().epoch);
  assert.equal(current().profile, null);
  assert.equal(current().suspended, true);
  current().finishCheck(current().beginCheck(), owner);
  assert.equal(current().revision, initial);
  current().finishCheck(current().beginCheck(), { ...owner, role: "ROLE_ADMIN" });
  assert.notEqual(current().revision, initial);
  const changed = current().revision;
  current().setLogout();
  assert.equal(current().suspended, false);
  current().finishCheck(current().beginCheck(), owner);
  assert.notEqual(current().revision, changed);
});
