import { useEffect, useRef, useState } from "react";
import apiClient from "@/lib/api";
import { bookmarkAction, parseBookmarks, type Bookmark } from "@/lib/bookmarks";
import type { MissingAnimalStatus } from "@/lib/homeFeed";

export function useBookmarks() {
  const [items, setItems] = useState<Bookmark[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const lock = useRef(false);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    apiClient.get("/me/bookmarks", { signal })
      .then(({ data }) => {
        if (!signal.aborted) setItems(parseBookmarks(data));
      })
      .catch(() => {
        if (!signal.aborted) setError("즐겨찾기를 불러오지 못했어요.");
      })
      .finally(() => {
        if (!signal.aborted) {
          lock.current = false;
          setBusy(false);
        }
      });
    return () => controller.abort();
  }, [version]);

  function reload() {
    setItems(null);
    setError("");
    setVersion(v => v + 1);
  }

  /** Returns true only when the server confirmed a removal. */
  async function toggle(id: string, status: MissingAnimalStatus) {
    const method = bookmarkAction(items, id, status);
    const signal = active.current?.signal;
    if (!method || !signal || signal.aborted || lock.current || !items) return;
    lock.current = true;
    setBusy(true);
    try {
      const response = await apiClient.request({ method, url: `/post/${id}/bookmark`, signal });
      if (signal.aborted) return;
      if (response.status !== 200 || response.data?.success !== true) throw new Error();
      if (method === "post") {
        reload();
        return;
      }
      setItems(items.filter(item => item.id !== id));
      // Another button takes this place at once. Keep it off for the second click of a double-click.
      setTimeout(() => {
        if (signal.aborted) return;
        lock.current = false;
        setBusy(false);
      }, 500);
      return true;
    } catch {
      if (signal.aborted) return;
      // A timeout or conflict can mean another tab already changed the row.
      // Do not send the opposite mutation until a fresh read has succeeded.
      setItems(null);
      setError("즐겨찾기 변경 결과를 확인하지 못했어요.");
      setBusy(false);
    }
  }

  return { items, busy, error, reload, toggle };
}
