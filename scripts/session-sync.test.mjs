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

test("이메일이 없어도 회원 식별자가 같으면 작성 화면을 유지한다", () => {
  const current = makeStore();
  const member = { ...owner, id: "member-1", email: "" };
  current().finishCheck(current().beginCheck(), member);
  const { revision } = current();
  current().expire(current().epoch);
  assert.equal(current().suspended, true);
  current().finishCheck(current().beginCheck(), member);
  assert.equal(current().revision, revision);
  current().finishCheck(current().beginCheck(), { ...member, id: "member-2" });
  assert.notEqual(current().revision, revision);
});

test("첫 확인은 이미 그린 화면을 다시 만들지 않고 나중에 로그인하면 새로 그린다", () => {
  const member = makeStore();
  member().finishCheck(member().beginCheck(), owner);
  assert.equal(member().revision, 0);
  const guest = makeStore();
  guest().finishCheck(guest().beginCheck(), null);
  guest().finishCheck(guest().beginCheck(), owner);
  assert.notEqual(guest().revision, 0);
  const ended = makeStore();
  ended().setLogout();
  const { revision } = ended();
  ended().finishCheck(ended().beginCheck(), owner);
  assert.notEqual(ended().revision, revision);
});

test("답을 받지 못한 첫 확인은 세지 않고 다른 탭이 알린 로그인은 화면을 새로 그린다", () => {
  const late = makeStore();
  late().finishCheck(late().beginCheck(), null, true);
  late().finishCheck(late().beginCheck(), owner);
  assert.equal(late().revision, 0);
  const told = makeStore();
  told().finishCheck(told().beginCheck(), null, true);
  told().finishCheck(told().beginCheck(true), owner);
  assert.notEqual(told().revision, 0);
});

test("확인하지 못한 상태와 로그아웃을 구분한다", () => {
  const current = makeStore();
  current().finishCheck(current().beginCheck(), null, true);
  assert.equal(current().unverified, true);
  assert.equal(current().resolved, true);
  const epoch = current().beginCheck();
  assert.equal(current().unverified, true, "다시 묻는 동안에는 아직 모르는 상태다");
  current().finishCheck(epoch, null);
  assert.equal(current().unverified, false);
});

test("확인하지 못한 로그아웃 직후의 거절은 로그아웃으로 단정하지 않는다", () => {
  const current = makeStore();
  current().finishCheck(current().beginCheck(), owner);
  current().setLogout();
  assert.equal(current().unverified, false);
  current().doubtLogout();
  assert.equal(current().unverified, true);
  assert.equal(current().requests, 1);
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, true, "로그아웃을 확인하지 못한 장애와 같은 거절일 수 있다");
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, true, "탭으로 돌아와 저절로 다시 물은 거절도 마찬가지다");
  current().requestCheck();
  current().finishCheck(current().beginCheck(), null, true);
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, true, "직접 물었을 때 답이 없었다면 그다음 거절로 단정하지 않는다");
  current().requestCheck();
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, false, "직접 다시 물어도 거절하면 로그아웃된 것이다");
  current().requestCheck();
  current().doubtLogout();
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, true, "앞서 물은 것은 새로 실패한 로그아웃의 답이 아니다");
  current().finishCheck(current().beginCheck(), owner);
  assert.equal(current().unverified, false);
  current().expire(current().epoch);
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, false, "답을 받은 뒤에는 의심하지 않는다");
  current().doubtLogout();
  current().setLogout();
  assert.equal(current().unverified, false);
  current().finishCheck(current().beginCheck(), null);
  assert.equal(current().unverified, false, "그사이 확인된 로그아웃은 의심하지 않는다");
});

test("요청이 거절되면 현재 로그인만 다시 확인하고 이전 로그인의 늦은 거절은 무시한다", () => {
  const current = makeStore();
  current().finishCheck(current().beginCheck(), owner);
  const { epoch } = current();
  current().requestCheck(epoch);
  assert.equal(current().requests, 1);
  assert.equal(current().isLogin, true);
  current().finishCheck(current().beginCheck(), owner);
  current().requestCheck(epoch);
  assert.equal(current().requests, 1);
  current().setLogout();
  current().requestCheck(current().epoch);
  assert.equal(current().requests, 1);
  current().requestCheck();
  assert.equal(current().requests, 2);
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
