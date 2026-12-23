import { useRef, useState } from "react";
import { isAxiosError, type AxiosResponse } from "axios";
import { writeProblem, type WriteProblem } from "./lostPostResponse";
import useIsLoginStore from "@/store/loginStore";

export function usePostWrite() {
  const revision = useIsLoginStore(state => state.revision);
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<WriteProblem | null>(null);

  async function save(send: () => Promise<AxiosResponse<unknown>>) {
    const before = useIsLoginStore.getState();
    // Also guard synchronous submits before React paints the disabled button.
    if (locked.current || !before.isLogin || before.revision !== revision) return false;
    locked.current = true;
    setPending(true);
    setProblem(null);
    let issue: WriteProblem | null;
    try {
      const response = await send();
      issue = writeProblem(response.status, response.data);
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      issue = writeProblem(response?.status, response?.data);
    }
    const session = useIsLoginStore.getState();
    // A check that overlapped the renewal of the login can hide the form of the same member meanwhile.
    if (!issue && session.revision === revision) {
      if (!session.isLogin) session.requestCheck();
      return true; // Stay locked during success navigation.
    }
    if (!issue) issue = writeProblem(undefined, null);
    setProblem(issue);
    locked.current = false;
    setPending(false);
    return false;
  }

  return { save, pending, problem };
}

export function PostWriteNotice({ problem }: { problem: WriteProblem | null }) {
  if (!problem) return null;
  return (
    <div role="alert" className="space-y-2 text-sm text-action-destructive">
      <p>{problem.message}</p>
      {problem.uncertain && (
        <>
          <p>다시 저장하기 전에 글이 반영됐는지 새 탭에서 확인해 주세요.</p>
          <div className="flex gap-4 text-content-primary underline">
            <a href="/profile" target="_blank" rel="noopener noreferrer">내 작성 목록 확인</a>
            <a href="/lost" target="_blank" rel="noopener noreferrer">실종 소식 확인</a>
          </div>
        </>
      )}
    </div>
  );
}
