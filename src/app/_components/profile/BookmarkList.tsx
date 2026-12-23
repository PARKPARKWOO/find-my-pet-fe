"use client";

import Link from "next/link";
import { Button } from "@/app/_components/ui/button";
import { useBookmarks } from "@/hooks/useBookmarks";
import useIsLoginStore from "@/store/loginStore";

const statusLabels = { SEARCHING: "찾는 중", SEEN: "목격", FOUND: "완료" };

export default function BookmarkList() {
  const isLogin = useIsLoginStore(s => s.isLogin);
  if (!isLogin) return null;
  return (
    <section aria-labelledby="bookmark-title" className="w-full space-y-3">
      <h2 id="bookmark-title" className="text-lg font-bold">즐겨찾기</h2>
      <SavedPosts />
    </section>
  );
}

function SavedPosts() {
  const { items, busy, error, reload, toggle } = useBookmarks();
  if (error) return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
      {error}
      <Button type="button" variant="outline" onClick={reload}>다시 확인</Button>
    </div>
  );
  if (!items) return <p role="status" className="text-sm">즐겨찾기를 불러오고 있어요.</p>;
  if (!items.length) return <p className="text-sm text-content-muted">즐겨찾기한 글이 없어요.</p>;

  return (
    <ul aria-busy={busy} className="divide-y rounded-xl border bg-surface-raised">
      {items.map(item => (
        <li key={item.id} className="flex items-center gap-3 p-3">
          <Link href={`/lost/${item.id}`} prefetch={false} className="min-w-0 flex-1 space-y-1 hover:underline">
            <span className="block text-xs text-content-secondary">{statusLabels[item.missingAnimalStatus]}</span>
            <span className="line-clamp-2 break-words text-sm font-medium">{item.title || "실종 소식"}</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => toggle(item.id, item.missingAnimalStatus)}
            aria-label={`${item.title || "실종 소식"} 즐겨찾기 해제`}
            className="shrink-0 px-3 text-xs"
          >
            해제
          </Button>
        </li>
      ))}
    </ul>
  );
}
