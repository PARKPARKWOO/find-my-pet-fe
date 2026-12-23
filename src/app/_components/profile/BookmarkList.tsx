"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/app/_components/ui/button";
import { useBookmarks } from "@/hooks/useBookmarks";
import type { Bookmark } from "@/lib/bookmarks";
import useIsLoginStore from "@/store/loginStore";

const statusLabels = { SEARCHING: "찾는 중", SEEN: "목격", FOUND: "완료" };

export default function BookmarkList() {
  const isLogin = useIsLoginStore(s => s.isLogin);
  return isLogin ? <SavedPosts /> : null;
}

function SavedPosts() {
  const { items, busy, error, reload, toggle } = useBookmarks();
  const heading = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState("");
  const loading = !items && !error;

  async function remove(item: Bookmark, row: HTMLElement | null) {
    const near = row?.nextElementSibling ?? row?.previousElementSibling;
    setNotice("");
    if (await toggle(item.id, item.missingAnimalStatus)) {
      setNotice(`${item.title || "실종 소식"} 글을 즐겨찾기에서 해제했어요.`);
      // The pressed button disappears with its row. Stay where the member is reading.
      if (near instanceof HTMLElement) {
        near.focus({ preventScroll: true });
        return;
      }
    }
    // The list is empty, or a failure replaced it with a message under this heading.
    heading.current?.focus();
  }

  return (
    <section aria-labelledby="bookmark-title" className="w-full space-y-3">
      <h2 id="bookmark-title" ref={heading} tabIndex={-1} className="text-lg font-bold focus:outline-none">즐겨찾기</h2>
      <p role="status" className={loading ? "text-sm" : "sr-only"}>
        {loading ? "즐겨찾기를 불러오고 있어요." : notice}
      </p>
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          {error}
          <Button type="button" variant="outline" onClick={() => { heading.current?.focus(); reload(); }}>다시 확인</Button>
        </div>
      )}
      {items?.length === 0 && <p className="text-sm text-content-muted">즐겨찾기한 글이 없어요.</p>}
      {!!items?.length && (
        <ul aria-busy={busy} className="divide-y rounded-xl border bg-surface-raised">
          {items.map(item => (
            <li key={item.id} tabIndex={-1} className="flex items-center gap-3 p-3 focus:outline-none">
              <Link href={`/lost/${item.id}`} prefetch={false} className="min-w-0 flex-1 space-y-1 hover:underline">
                <span className="block text-xs text-content-secondary">{statusLabels[item.missingAnimalStatus]}</span>
                <span className="line-clamp-2 break-words text-sm font-medium">{item.title || "실종 소식"}</span>
              </Link>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={event => remove(item, event.currentTarget.closest("li"))}
                aria-label={`${item.title || "실종 소식"} 즐겨찾기 해제`}
                className="h-11 shrink-0 px-3 text-xs"
              >
                해제
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
