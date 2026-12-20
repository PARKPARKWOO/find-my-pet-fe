import { unstable_cache } from "next/cache";
import { z } from "zod";
import { BASE_URL } from "@/app/constant/api";

/**
 * 지역별 유기동물 페이지(/abandonment/region/*)용 서버 헬퍼.
 * 백엔드 지역 lookup(공공데이터 시도/시군구 코드)을 SSR 에서 조회한다.
 * URL 은 한글 지역명(SEO), 코드 변환은 서버에서만.
 */
export interface RegionItem {
  orgCd: string;
  orgdownNm: string;
  uprCd: string | null;
}

export interface AbandonedSummary {
  desertionNo: string;
  kindCd: string | null;
  popfile: string | null;
  sexCd: string | null;
  age: string | null;
  happenPlace: string | null;
  happenDt: string | null;
  careNm: string | null;
  careTel: string | null;
  careAddr: string | null;
  processState: string | null;
  noticeEdt?: string | null;
  effectiveNoticeEdt?: string | null;
  noticeClosed?: boolean | null;
}

export interface AbandonedPage {
  contents: AbandonedSummary[];
  totalCount: number;
  hasNextPage: boolean;
}

const REGION_REVALIDATE = 86_400; // 시도/시군구 목록은 사실상 불변 — 1일
const LIST_REVALIDATE = 1_800;

const regionSchema = z.object({
  orgCd: z.string().trim().min(1).nullable(),
  orgdownNm: z.string().trim().regex(/^[가-힣A-Za-z0-9 ·-]+$/).nullable(),
  uprCd: z.string().nullable(),
});

const text = z.string().nullable();
const noticeSchema = z.object({
  desertionNo: z.string().trim().regex(/^[A-Za-z0-9_-]+$/),
  kindCd: text,
  popfile: text,
  sexCd: text,
  age: text,
  happenPlace: text,
  happenDt: text,
  careNm: text,
  careTel: text,
  careAddr: text,
  processState: text,
  noticeEdt: text.optional(),
  effectiveNoticeEdt: text.optional(),
  noticeClosed: z.literal(false),
});

const pageSchema = z.object({
  contents: z.array(noticeSchema),
  totalCount: z.number().int().nonnegative().safe(),
  hasNextPage: z.boolean(),
}).refine(({ contents, totalCount, hasNextPage }) =>
  (contents.length === 0) === (totalCount === 0) &&
  totalCount >= contents.length && hasNextPage === (totalCount > contents.length),
);

// Cache successful, validated data only. An error envelope can also have HTTP 200.
async function readRegionData(path: string): Promise<unknown> {
  const response = await fetch(`${BASE_URL}/abandoned-animals${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("Regional data unavailable");
  const body = await response.json();
  if (body?.success !== true) throw new Error("Invalid regional response");
  return body.data;
}

const lookup = unstable_cache(
  async (uprCd?: string): Promise<RegionItem[]> => {
    const path = uprCd ? `/sigungu?uprCd=${encodeURIComponent(uprCd)}` : "/sido";
    const rows = z.array(regionSchema).parse(await readRegionData(path));
    // The public lookup may omit a district code or name. Neither row is linkable.
    const regions = rows.filter((row): row is RegionItem =>
      !!row.orgCd && !!row.orgdownNm && !/^(null|undefined)$/i.test(row.orgdownNm),
    );
    if (!regions.length || (uprCd && regions.some((row) => row.uprCd !== null && row.uprCd !== uprCd))) {
      throw new Error("Incomplete regional lookup");
    }
    return regions;
  },
  ["fmp-region-lookup", BASE_URL],
  { revalidate: REGION_REVALIDATE },
);

export function fetchSidoList(): Promise<RegionItem[]> {
  return lookup();
}

export function fetchSigunguList(uprCd: string): Promise<RegionItem[]> {
  return lookup(uprCd);
}

const fetchNotices = unstable_cache(
  async (query: string) => pageSchema.parse(await readRegionData(`?${query}`)),
  ["fmp-region-notices", BASE_URL],
  { revalidate: LIST_REVALIDATE },
);

/** 한글 시도명 → 코드. Next dynamic param 은 percent-encoding 상태로 올 수 있어 호출측에서 decode 해 넘긴다. */
export async function resolveSido(sidoName: string): Promise<RegionItem | null> {
  const list = await fetchSidoList();
  return list.find((s) => s.orgdownNm === sidoName) ?? null;
}

export async function resolveSigungu(
  uprCd: string,
  sigunguName: string,
): Promise<RegionItem | null> {
  const list = await fetchSigunguList(uprCd);
  return list.find((s) => s.orgdownNm === sigunguName) ?? null;
}

export async function fetchAbandonedByRegion(params: {
  uprCd: string;
  orgCd?: string;
  numOfRows?: number;
}): Promise<AbandonedPage> {
  const q = new URLSearchParams({
    pageNo: "1",
    numOfRows: String(params.numOfRows ?? 20),
    uprCd: params.uprCd,
    noticeStatus: "OPEN",
  });
  if (params.orgCd) q.set("orgCd", params.orgCd);
  return fetchNotices(q.toString());
}

export const SITE_DOMAIN = "https://findmypet.platformholder.site";

export function regionPath(sidoName: string, sigunguName?: string): string {
  const base = `/abandonment/region/${encodeURIComponent(sidoName)}`;
  return sigunguName ? `${base}/${encodeURIComponent(sigunguName)}` : base;
}

/** 페이지에서 받은 dynamic param 을 안전하게 decode (이중 인코딩 방어 포함). */
export function decodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** 시군구 페이지 하단 보호소 안내용 — 공고에서 보호소 정보 dedupe 추출. */
export function extractShelters(contents: AbandonedSummary[]) {
  const map = new Map<string, { name: string; tel: string | null; addr: string | null }>();
  for (const c of contents) {
    if (!c.careNm || map.has(c.careNm)) continue;
    map.set(c.careNm, { name: c.careNm, tel: c.careTel, addr: c.careAddr });
  }
  return Array.from(map.values());
}
