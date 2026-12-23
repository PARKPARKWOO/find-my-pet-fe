"use client";

import { Activity, Fragment, type ReactNode } from "react";
import useIsLoginStore from "@/store/loginStore";

export function ViewerBoundary({ children }: { children: ReactNode }) {
  const revision = useIsLoginStore(state => state.revision);
  const suspended = useIsLoginStore(state => state.suspended);
  return <Fragment key={revision + "-" + suspended}>{children}</Fragment>;
}

export function SessionBoundary({ children, draft = false }: { children: ReactNode; draft?: boolean }) {
  const { isLogin, resolved, revision, suspended } = useIsLoginStore();
  const keepDraft = draft && suspended;
  return (
    <>
      {!isLogin && (
        <div role="status" className="my-8 space-y-3 text-center">
          {!resolved ? <p>로그인 상태를 확인하고 있어요.</p> :
            keepDraft ? <>
              <p>로그인 상태를 확인할 수 없어 작성 중인 내용을 숨겼어요.</p>
              <a className="underline" href="/" target="_blank" rel="noopener noreferrer">
                새 탭에서 같은 계정으로 로그인한 뒤 이 탭으로 돌아와 주세요.
              </a>
            </> : <p>로그인 후 이용할 수 있어요. 화면 위의 로그인 버튼을 눌러 주세요.</p>}
        </div>
      )}
      {(isLogin || keepDraft) && (
        <Activity key={revision} mode={isLogin ? "visible" : "hidden"}>{children}</Activity>
      )}
    </>
  );
}
