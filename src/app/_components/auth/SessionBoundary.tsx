"use client";

import { Activity, Fragment, useState, type ReactNode } from "react";
import { Button } from "@/app/_components/ui/button";
import useIsLoginStore from "@/store/loginStore";

/** Reload the page only when a different viewer is confirmed. Notes being typed survive a recheck. */
export function ViewerBoundary({ children }: { children: ReactNode }) {
  const revision = useIsLoginStore(state => state.revision);
  return <Fragment key={revision}>{children}</Fragment>;
}

export function SessionBoundary({ children, draft = false }: { children: ReactNode; draft?: boolean }) {
  const { isLogin, revision, suspended } = useIsLoginStore();
  // Only a page that was on screen can hold something the member wrote.
  const [shown, setShown] = useState(-1);
  if (isLogin && shown !== revision) setShown(revision);
  const keepDraft = draft && suspended && shown === revision;
  return (
    <>
      {!isLogin && <SessionNotice keepDraft={keepDraft} />}
      {(isLogin || keepDraft) && (
        <Activity key={revision} mode={isLogin ? "visible" : "hidden"}>{children}</Activity>
      )}
    </>
  );
}

function SessionNotice({ keepDraft }: { keepDraft: boolean }) {
  const { resolved, unverified, requestCheck } = useIsLoginStore();
  const message = !resolved ? "로그인 상태를 확인하고 있어요."
    : keepDraft ? "로그인 상태를 확인하지 못해 작성 중인 내용을 숨겼어요. 내용은 이 탭에 남아 있어요."
    : unverified ? "로그인 상태를 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요."
    : "로그인 후 이용할 수 있어요. 화면 위의 로그인 버튼을 눌러 주세요.";
  return (
    <div className="my-8 space-y-3 text-center">
      <p role="status">{message}</p>
      {resolved && (keepDraft || unverified) && (
        <Button type="button" variant="outline" className="h-11" onClick={() => requestCheck()}>다시 확인</Button>
      )}
      {resolved && keepDraft && (
        <p>
          <a className="underline" href="/" target="_blank" rel="noopener noreferrer">
            로그아웃됐다면 새 탭에서 같은 계정으로 로그인한 뒤 이 탭으로 돌아와 주세요.
          </a>
        </p>
      )}
    </div>
  );
}
