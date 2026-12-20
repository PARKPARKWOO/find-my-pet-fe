import { serializeJsonLd } from "@/lib/jsonLd";
import { toAbandonmentSeed } from "@/lib/homeFeed";
import { notFound, permanentRedirect } from "next/navigation";
import { clampPageToTotal, isCanonicalPageQuery, parseShelterPage, shelterPagePath } from "@/lib/pagination";
import { getOpenNoticePage } from "@/lib/homeFeed.server";
import type { Metadata } from "next";
import Link from "next/link";
import AbandonmentList from "@/app/_components/main/AbandonmentList";
import { SITE_DOMAIN } from "@/lib/region";

const PAGE_URL = `${SITE_DOMAIN}/abandonment`;
const TITLE = "보호소에서 가족을 기다려요";
const DESCRIPTION =
  "동물보호관리시스템 공공데이터를 바탕으로 전국 보호소의 유기동물 보호 공고를 확인합니다. 지역별 공고와 보호소 정보도 함께 볼 수 있습니다.";

type Query = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<Query> };

function resolveQuery(query: Query) {
  const { page, type, status, sido, sigungu } = query;
  const raw = (Array.isArray(page) ? page[0] : page) ?? null;
  const number = parseShelterPage(raw);
  if (number === null) notFound();
  if (Array.isArray(page) || !isCanonicalPageQuery(raw, number)) {
    const normalized = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (key === "page" || value === undefined) continue;
      for (const part of Array.isArray(value) ? value : [value]) normalized.append(key, part);
    }
    if (number !== 1) normalized.set("page", String(number));
    permanentRedirect(normalized.size ? `/abandonment?${normalized}` : "/abandonment");
  }
  const open = !sido && !sigungu && (!type || type === "ALL") && (!status || status === "OPEN");
  const url = open ? SITE_DOMAIN + shelterPagePath(number) : PAGE_URL;
  const title = open && number > 1 ? `${TITLE} · ${number}페이지` : TITLE;
  return { number, open, url, title };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { title, open, url } = resolveQuery(await searchParams);
  return {
    title: `${title} | 파인드마이펫`,
    description: DESCRIPTION,
    alternates: { canonical: url },
    ...(!open && { robots: { index: false, follow: true } }),
    openGraph: {
      type: "website", url, siteName: "파인드마이펫", locale: "ko_KR",
      title, description: DESCRIPTION,
      images: [{ url: "/og.jpg", width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function AbandonmentIndexPage({ searchParams }: Props) {
  const { number, open, url, title } = resolveQuery(await searchParams);
  const initialPage = open ? toAbandonmentSeed(await getOpenNoticePage(number), number) : undefined;
  if (initialPage && clampPageToTotal(number, initialPage.data.totalCount, 20) !== number) notFound();
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "홈", item: SITE_DOMAIN },
      { "@type": "ListItem", position: 2, name: title, item: url },
    ],
  };
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url,
    description: DESCRIPTION,
    inLanguage: "ko-KR",
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionJsonLd) }}
      />
      <nav aria-label="현재 위치" className="text-xs text-muted-foreground">
        <Link href="/" className="underline">
          홈
        </Link>{" "}
        / {TITLE}
      </nav>
      <h1 className="mt-2 text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{DESCRIPTION}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        공고 상태와 보호소의 최신 안내는 해당 보호소에 직접 확인해 주세요.{" "}
        <Link href="/abandonment/region" className="text-forest underline">
          지역별 보호 공고 보기
        </Link>
      </p>
      <section className="mt-8" aria-label="유기동물 보호 공고 목록">
        {/* Keep every public page visible without React’s streamed segment reveal script. */}
        <AbandonmentList
          key={open ? number : "filtered"}
          initialPage={initialPage}
          initialError={open && !initialPage}
          linkedPages={open}
        />
      </section>
    </main>
  );
}
