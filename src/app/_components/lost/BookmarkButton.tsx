"use client";

import { Star } from "lucide-react";
import useIsLoginStore from "@/store/loginStore";
import { Button } from "@/app/_components/ui/button";
import { useBookmarks } from "@/hooks/useBookmarks";
import { bookmarkAction } from "@/lib/bookmarks";
import type { MissingAnimalStatus } from "@/lib/homeFeed";

interface Props {
  postId: string;
  status: MissingAnimalStatus;
}

export default function BookmarkButton(props: Props) {
  const isLogin = useIsLoginStore(s => s.isLogin);
  if (isLogin) return <MemberButton key={props.postId} {...props} />;
  if (props.status === "FOUND") return null;
  return (
    <Button type="button" variant="outline" disabled title="로그인 후 사용 가능" className="gap-1">
      <Star size={16} aria-hidden />
      <span className="text-xs">즐겨찾기</span>
    </Button>
  );
}

function MemberButton({ postId, status }: Props) {
  const { items, busy, error, reload, toggle } = useBookmarks();
  if (error) return (
    <div role="alert" className="flex flex-wrap items-center gap-1 text-xs">
      {error}
      <Button type="button" variant="link" onClick={reload}>다시 확인</Button>
    </div>
  );

  const action = bookmarkAction(items, postId, status);
  if (!action && status === "FOUND") return null;
  const saved = action === "delete";
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => toggle(postId, status)}
      disabled={!action || busy}
      aria-busy={!items || busy}
      className="gap-1"
    >
      <Star size={16} fill={saved ? "#F59E0B" : "transparent"} color={saved ? "#F59E0B" : "currentColor"} aria-hidden />
      <span className="text-xs">{saved ? "즐겨찾기 해제" : "즐겨찾기"}</span>
    </Button>
  );
}
