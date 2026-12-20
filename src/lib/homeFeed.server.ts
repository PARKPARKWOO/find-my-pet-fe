import "server-only";

import { BASE_URL } from "@/app/constant/api";
import {
  parseAbandonmentPage,
  parseLostCards,
  type AbandonedAnimalSummary,
  type FeedSource,
  type HomeFeedSnapshot,
  type LostPetSummary,
  type PagePayload,
} from "./homeFeed";
import { unstable_cache } from "next/cache";

// Never cache an error envelope or a malformed HTTP 200 from the upstream API.
async function readPublicPage(path: string) {
  const response = await fetch(BASE_URL.replace(/\/$/, "") + path, {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (response.status !== 200) throw new Error("Public feed unavailable");
  return response.json();
}

async function readOpenNotices(pageNo = 1) {
  const page = parseAbandonmentPage(
    await readPublicPage(`/abandoned-animals?pageNo=${pageNo}&numOfRows=20&noticeStatus=OPEN`),
  );
  if (page.contents.some(item => item.noticeClosed)) throw new Error("Unexpected closed notice");
  return page;
}

const cachedNotices = unstable_cache(readOpenNotices, ["open-notices-v1", BASE_URL], { revalidate: 1800 });

async function isolate<T>(read: () => Promise<PagePayload<T>>): Promise<FeedSource<T>> {
  try {
    return { status: "success", data: await read() };
  } catch {
    return { status: "error" };
  }
}

export function getLostFirstPage(): Promise<FeedSource<LostPetSummary>> {
  return isolate(async () => parseLostCards(
    await readPublicPage("/posts?pageSize=5&pageOffset=0&orderBy=CREATED_AT_DESC"),
  ));
}

export function getAbandonmentFirstPage(): Promise<FeedSource<AbandonedAnimalSummary>> {
  return isolate(process.env.FMP_E2E === "1" ? readOpenNotices : cachedNotices);
}

// Only page one is shared with the home cache. Do not persist arbitrary page keys.
export function getOpenNoticePage(page: number): Promise<FeedSource<AbandonedAnimalSummary>> {
  return page === 1 ? getAbandonmentFirstPage() : isolate(() => readOpenNotices(page));
}

export async function getHomeFeedSnapshot(): Promise<HomeFeedSnapshot> {
  const [lost, abandonment] = await Promise.all([getLostFirstPage(), getAbandonmentFirstPage()]);
  return { lost, abandonment };
}
