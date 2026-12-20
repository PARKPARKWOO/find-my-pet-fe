import { NextResponse, type NextRequest } from "next/server";
import {
  SHELTER_HEADER,
  encodeShelterResult,
  fetchShelterDetail,
  isShelterId,
} from "@/lib/abandonmentDetail";
import { LOST_HEADER, encodeLostResult, fetchLostDetail, isLostId } from "@/lib/lostDetail";

export const config = { matcher: ["/abandonment/:detail", "/lost/:id"] };

// Respond before App Router streams a successful shell or emits error-page noindex.
function unavailable(section: string, id: string, head: boolean) {
  const label = section === "lost" ? "실종 소식" : "보호 공고";
  const message = section === "lost" ? "실종 소식을 불러오지 못했어요" : "보호 공고를 불러오지 못했어요";
  const list = section === "lost" ? "/lost" : "/abandonment";
  const retry = list + "/" + encodeURIComponent(id);
  return new Response(head ? null : `<!doctype html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${message} | 파인드마이펫</title>
<style>body{font:1rem/1.7 system-ui,sans-serif;color:#16382c;margin:12vh auto;padding:1.5rem;max-width:32rem;word-break:keep-all}h1{font-size:1.5rem}a{display:inline-block;color:#186242;margin-right:1.5rem;padding:.8rem 0;font-weight:700}</style>
</head><body><main><h1>${message}</h1>
<p>잠시 후 다시 시도해 주세요.</p>
<a href="${retry}">다시 시도</a><a href="${list}">${label} 목록</a>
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
  headers.delete(LOST_HEADER);
  const next = () => NextResponse.next({ request: { headers } });
  if (request.method !== "GET" && request.method !== "HEAD") return next();

  const match = /^\/(abandonment|lost)\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!match) return next();
  const [, section, segment] = match;
  let id: string;
  try {
    id = decodeURIComponent(segment);
  } catch {
    return next();
  }
  const head = request.method === "HEAD";
  if (section === "lost") {
    if (!isLostId(id)) return next();
    const post = await fetchLostDetail(id);
    if (post.state === "unavailable") return unavailable(section, id, head);
    headers.set(LOST_HEADER, encodeLostResult(post));
    return next();
  }
  if (!isShelterId(id)) return next();

  const result = await fetchShelterDetail(id);
  if (result.state === "unavailable") return unavailable(section, id, head);
  const encoded = encodeShelterResult(result);
  if (encoded) headers.set(SHELTER_HEADER, encoded);
  return next();
}
