import { NextResponse, type NextRequest } from "next/server";
import {
  SHELTER_HEADER,
  encodeShelterResult,
  fetchShelterDetail,
  isShelterId,
} from "@/lib/abandonmentDetail";

export const config = { matcher: "/abandonment/:detail" };

// Respond before App Router streams a successful shell or emits error-page noindex.
function unavailable(id: string, head: boolean) {
  const retry = "/abandonment/" + encodeURIComponent(id);
  return new Response(head ? null : `<!doctype html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>보호 공고를 불러오지 못했어요 | 파인드마이펫</title>
<style>body{font:1rem/1.7 system-ui,sans-serif;color:#16382c;margin:12vh auto;padding:1.5rem;max-width:32rem;word-break:keep-all}h1{font-size:1.5rem}a{display:inline-block;color:#186242;margin-right:1.5rem;padding:.8rem 0;font-weight:700}</style>
</head><body><main><h1>보호 공고를 불러오지 못했어요</h1>
<p>공고 상태를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.</p>
<a href="${retry}">다시 시도</a><a href="/abandonment">보호 공고 목록</a>
</main></body></html>`, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "60",
    },
  });
}

export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  // Never pass a caller's copy through, including on the regional index,
  // malformed IDs, non-read requests and oversized upstream responses.
  headers.delete(SHELTER_HEADER);
  const next = () => NextResponse.next({ request: { headers } });
  if (request.method !== "GET" && request.method !== "HEAD") return next();

  const segment = /^\/abandonment\/([^/]+)\/?$/.exec(request.nextUrl.pathname)?.[1];
  if (!segment) return next();
  let id: string;
  try {
    id = decodeURIComponent(segment);
  } catch {
    return next();
  }
  if (!isShelterId(id)) return next();

  const result = await fetchShelterDetail(id);
  if (result.state === "unavailable") return unavailable(id, request.method === "HEAD");
  const encoded = encodeShelterResult(result);
  if (encoded) headers.set(SHELTER_HEADER, encoded);
  return next();
}
