import { unstable_cache } from "next/cache";
import type { MetadataRoute } from "next";
import { BASE_URL } from "@/app/constant/api";
import { getAllGuides } from "@/lib/parseGuide";
import { isShelterId } from "@/lib/shelterId";
import { regionLinks } from "@/lib/regionLinks";
import { happenDtCutoff, isNoticeClosed, normalizeYyyyMmDd } from "@/lib/abandonment";

const DOMAIN_URL = "https://findmypet.platformholder.site";
const SITEMAP_MAX_URLS = 50_000;
const POSTS_PAGE_SIZE = 100;
const POSTS_MAX_PAGES = 100; // 보호 공고의 32,000건 한도와 함께 사이트맵 크기 제한 안에서 수집한다.

/**
 * 유기동물 공고 신선도 윈도우(일) — **주 필터가 아니라 폭주 방어용 backstop 이다.**
 *
 * ⚠️ 예전 주석에 있던 "경과일별 `종료*` 비율(~108일 53.0% / ~112일 65.3%)" 표는 폐기했다.
 *    그 수치는 `processState` 를 측정한 값인데, 상류(data.go.kr)가 이 필드를 갱신하지 않아
 *    100일 지난 공고도 96~99% 가 "보호중" 으로 내려온다. 90일이라는 숫자의 근거 전체가
 *    사실이 아닌 필드에서 나왔던 셈이라 그대로 두면 다음 사람이 같은 착각을 반복한다.
 *
 * 실제 종료 판정은 백엔드 `noticeClosed` 이고, 그 필터는 두 겹으로 건다:
 *  1) 서버사이드 — 목록 API 에 `noticeStatus=OPEN` 을 명시해 진행중만 받는다.
 *  2) 클라이언트 — {@link isNoticeClosed} 로 항목 단위 재확인한다.
 *
 * 신선도 윈도우는 오래된 데이터가 대량 유입되는 사고 때 sitemap 이 무한정 부풀지 않게 막는
 * 별도 backstop 이며 OPEN/CLOSED 판정에는 관여하지 않는다.
 */
const ABANDONED_FRESHNESS_DAYS = 90;

/** 느린 목록 조회가 전체 사이트맵 응답을 막지 않도록 수집 시간을 제한한다. */
const COLLECT_BUDGET_MS = 35_000;

/** 개별 요청 상한. 하나가 멈춰도 전체 예산을 혼자 다 먹지 못하게 한다. */
const REQUEST_TIMEOUT_MS = 8_000;

/**
 * 유기동물 목록을 한 번에 몇 페이지씩 가져올지.
 *
 * 직렬 160회는 왕복 지연만으로 예산을 넘긴다. 페이지 단위 조기 종료 조건(아래 {@link fetchAllAbandoned}
 * 참고)은 그대로 유지하고, 종료 지점을 지나친 페이지는 버린다 — 최대 {@link ABANDONED_BATCH} - 1
 * 페이지를 헛읽지만 그 대가로 수집 시간이 배수로 줄어든다.
 */
const ABANDONED_BATCH = 8;

interface Deadline {
  expired(): boolean;
  remaining(): number;
}

function makeDeadline(budgetMs: number): Deadline {
  const end = Date.now() + budgetMs;
  return {
    expired: () => Date.now() >= end,
    remaining: () => Math.max(0, end - Date.now()),
  };
}

// 매번 원본을 조회한다. 잘린 응답이나 200 오류를 개별 페이지로 저장하지 않는다.
async function fetchJson(url: string, deadline: Deadline): Promise<any | null> {
  const budget = Math.min(REQUEST_TIMEOUT_MS, deadline.remaining());
  if (budget <= 0) return null;

  return new Promise<any | null>((resolve) => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, budget);
    fetch(url, {
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then((res) => (res.status === 200 ? res.json() : null))
      .then(
        (json) => {
          clearTimeout(timer);
          resolve(json);
        },
        () => {
          clearTimeout(timer);
          resolve(null);
        },
      );
  });
}

interface ApiPostSummary {
  id: string;
  deleted?: boolean;
  deletedAt?: string | null;
}

interface ApiAbandonedSummary {
  desertionNo: string;
  happenDt?: string | null;
  /** 원본 법정 공고 종료일. 표시용 사실이며 상태 판정에는 쓰지 않는다. */
  noticeEdt?: string | null;
  /** 백엔드가 계산한 표시용 종료일. */
  effectiveNoticeEdt?: string | null;
  /** 백엔드가 판정한 공고 종료 여부. */
  noticeClosed?: boolean | null;
  processState?: string | null;
}

// A failed collector must not make its prefix look like the complete sitemap.
// Check totals before filtering deleted, invalid or expired entries.
function checkPage(json: any, seen: number, source: string) {
  const data = json?.data;
  const total = data?.totalCount;
  if (json?.success !== true || !Array.isArray(data?.contents) ||
      typeof data.hasNextPage !== "boolean" ||
      (total != null && (!Number.isSafeInteger(total) || total < 0 ||
        (!data.hasNextPage && seen + data.contents.length < total)))) {
    throw new Error(source);
  }
  return data;
}

async function fetchLostIds(deadline: Deadline): Promise<string[]> {
  const result: string[] = [];
  let seen = 0;
  for (let page = 0; page < POSTS_MAX_PAGES; page++) {
    const json = await fetchJson(
      `${BASE_URL}/posts?pageSize=${POSTS_PAGE_SIZE}&pageOffset=${page}&orderBy=CREATED_AT_DESC`,
      deadline,
    );
    const data = checkPage(json, seen, "lost");
    seen += data.contents.length;
    for (const item of data.contents as ApiPostSummary[]) {
      if (!item || item.deleted || item.deletedAt != null) continue;
      if (typeof item.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
        result.push(item.id);
      }
    }
    if (!data.hasNextPage) return result;
  }
  throw new Error("lost-limit");
}

// OPEN and noticeClosed determine visibility. The upstream fallback need not
// be sorted, so skip old items individually, never all the pages after one.
async function fetchAllAbandoned(deadline: Deadline): Promise<string[]> {
  const result: string[] = [];
  const PAGE = 200;
  const MAX_PAGES = 160;
  const cutoff = happenDtCutoff(ABANDONED_FRESHNESS_DAYS);
  let seen = 0;
  let stopped = false;
  for (let start = 1; start <= MAX_PAGES && !stopped; start += ABANDONED_BATCH) {
    if (deadline.expired()) throw new Error("deadline");
    const pageNos: number[] = [];
    for (let p = start; p < start + ABANDONED_BATCH && p <= MAX_PAGES; p++) pageNos.push(p);
    const batch = await Promise.all(
      pageNos.map((pageNo) =>
        // noticeStatus=OPEN 은 백엔드 기본값이기도 하지만 명시해서 보낸다 —
        // 기본값이 바뀌어도 sitemap 이 종료 공고를 색인 요청하는 사고로 이어지지 않게.
        fetchJson(
          `${BASE_URL}/abandoned-animals?pageNo=${pageNo}&numOfRows=${PAGE}&noticeStatus=OPEN`,
          deadline,
        ),
      ),
    );

    // 배치는 병렬로 받았지만 판정은 반드시 페이지 순서대로 한다 — 종료 지점 뒤의 페이지를
    // 결과에 섞으면 신선도 윈도우가 무의미해진다.
    for (let i = 0; i < batch.length; i++) {
      const json = batch[i];
      const { contents } = checkPage(json, seen, "shelter");
      seen += contents.length;
      for (const item of contents as ApiAbandonedSummary[]) {
        if (!isShelterId(item?.desertionNo)) continue;
        const date = normalizeYyyyMmDd(item.happenDt);
        if (date !== null && date < cutoff) continue;
        if (typeof item.noticeClosed !== "boolean" || isNoticeClosed(item)) continue;
        result.push(item.desertionNo);
      }
      if (json?.data?.hasNextPage !== true) {
        stopped = true;
        break;
      }
    }
  }

  if (!stopped) throw new Error("shelter-limit");
  return result;
}

async function fetchRegionUrls(deadline: Deadline): Promise<string[]> {
  const sidoJson = await fetchJson(`${BASE_URL}/abandoned-animals/sido`, deadline);
  if (sidoJson?.success !== true || !Array.isArray(sidoJson.data)) throw new Error("regions");
  const valid = regionLinks(sidoJson.data);
  if (sidoJson.data.length && !valid.length) throw new Error("regions");

  // 시도는 17개뿐이라 한 번에 병렬로 받는다 — 직렬로 돌리면 왕복 지연만으로 예산을 갉아먹는다.
  const sigungu = await Promise.all(
    valid.map((s) =>
      fetchJson(
        `${BASE_URL}/abandoned-animals/sigungu?uprCd=${encodeURIComponent(s.orgCd)}`,
        deadline,
      ),
    ),
  );

  const urls: string[] = [];
  valid.forEach((sido, i) => {
    urls.push(`${DOMAIN_URL}/abandonment/region/${sido.slug}`);
    const response = sigungu[i];
    if (response?.success !== true || !Array.isArray(response.data)) throw new Error("districts");
    const districts = regionLinks(response.data, sido.orgCd);
    if (response.data.length && !districts.length) throw new Error("districts");
    for (const district of districts) {
      urls.push(`${DOMAIN_URL}/abandonment/region/${sido.slug}/${district.slug}`);
    }
  });
  return urls;
}

/** URL 중복 제거 — 먼저 등장한 엔트리를 유지한다. */
function dedupeByUrl(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  const seen = new Set<string>();
  const unique: MetadataRoute.Sitemap = [];
  for (const entry of entries) {
    if (!entry?.url || seen.has(entry.url)) continue;
    seen.add(entry.url);
    unique.push(entry);
  }
  return unique;
}

// 성공한 한 묶음의 공개 식별자와 지역 경로만 재검증한다.
// 만료 후 갱신이 실패해도 서로 다른 시점의 페이지를 섞지 않는다.
const notices = unstable_cache(
  () => fetchAllAbandoned(makeDeadline(COLLECT_BUDGET_MS)),
  ["sitemap-open-ids-v1", BASE_URL], { revalidate: 1800 },
);
const regions = unstable_cache(
  () => fetchRegionUrls(makeDeadline(COLLECT_BUDGET_MS)),
  ["sitemap-regions-v1", BASE_URL], { revalidate: 86_400 },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 삭제된 실종 소식이 예전 캐시에서 복원되지 않도록 실종 목록은 매 요청 새로 읽는다.
  const [lostIds, abandoned, regionUrls] = await Promise.all([
    fetchLostIds(makeDeadline(COLLECT_BUDGET_MS)),
    notices(),
    regions(),
  ]);

  // 작성 시각과 발견일은 문서 수정일이 아니다. 명시적인 수정일이 있는 문서만 lastmod를 제공한다.
  const lostPosts: MetadataRoute.Sitemap = lostIds.map((id) => ({
    url: `${DOMAIN_URL}/lost/${id}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const abandonedPages: MetadataRoute.Sitemap = abandoned.map((id) => ({
    url: `${DOMAIN_URL}/abandonment/${id}`,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  const guideEntries: MetadataRoute.Sitemap = getAllGuides().map((guide) => ({
    url: `${DOMAIN_URL}/guide/${guide.slug}`,
    lastModified: guide.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.4,
  }));

  const staticPages: MetadataRoute.Sitemap = [
    { url: DOMAIN_URL, changeFrequency: "daily", priority: 1.0 },
    { url: `${DOMAIN_URL}/abandonment/region`, changeFrequency: "daily", priority: 0.6 },
    { url: `${DOMAIN_URL}/guide`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${DOMAIN_URL}/faq`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${DOMAIN_URL}/flyer`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${DOMAIN_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${DOMAIN_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${DOMAIN_URL}/lost`, changeFrequency: "daily", priority: 0.8 },
    { url: `${DOMAIN_URL}/abandonment`, changeFrequency: "daily", priority: 0.8 },
  ];

  const regionPages: MetadataRoute.Sitemap = regionUrls.map((url) => ({
    url,
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));

  const entries = dedupeByUrl([
    ...staticPages,
    ...guideEntries,
    ...regionPages,
    ...lostPosts,
    ...abandonedPages,
  ]);
  if (entries.length > SITEMAP_MAX_URLS) throw new Error("url-limit");
  return entries;
}
