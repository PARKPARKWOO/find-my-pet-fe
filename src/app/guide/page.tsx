import type { Metadata } from "next";
import Link from "next/link";
import { serializeJsonLd } from "@/lib/jsonLd";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { GUIDE_CATALOG } from "@/content/guideCatalog";
import { GUIDE_PRIMARY_ACTIONS, LOST_GUIDE_STEPS } from "@/content/lostGuide";
import { GuideCard } from "./_components/GuideCard";
import { LostGuideSteps } from "./_components/LostGuideSteps";

const GUIDE_URL = "https://findmypet.platformholder.site/guide";
const GUIDE_TITLE = "반려동물 실종 시 대처법 — 실종동물 찾는법 단계별 가이드";
const GUIDE_DESCRIPTION =
  "강아지·고양이를 잃어버렸을 때 신고하는 방법부터 주변 수색, 실종 전단지 만들기, 전국 보호소 공고 확인까지 차례로 안내합니다.";
const REVIEWED_AT = "2026-12-20";

function formatReviewedDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export const metadata: Metadata = {
  title: `${GUIDE_TITLE} | 파인드마이펫`,
  description: GUIDE_DESCRIPTION,
  alternates: { canonical: GUIDE_URL },
  openGraph: {
    type: "website",
    url: GUIDE_URL,
    siteName: "파인드마이펫",
    locale: "ko_KR",
    title: GUIDE_TITLE,
    description: GUIDE_DESCRIPTION,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: GUIDE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: GUIDE_TITLE,
    description: GUIDE_DESCRIPTION,
    images: ["/og.jpg"],
  },
};

const collectionJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: GUIDE_TITLE,
  description: GUIDE_DESCRIPTION,
  url: GUIDE_URL,
  inLanguage: "ko-KR",
  mainEntity: {
    "@type": "ItemList",
    itemListElement: GUIDE_CATALOG.map((guide, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: guide.title,
      url: new URL(guide.href, GUIDE_URL).toString(),
    })),
  },
};

const officialSources = LOST_GUIDE_STEPS.flatMap((step) => step.sourceLinks).filter(
  (source, index, sources) => sources.findIndex(({ url }) => url === source.url) === index,
);

export default function GuidePage() {
  return (
    <main className="pt-12 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(collectionJsonLd),
        }}
      />

      <header className="max-w-[46rem]">
        <p className="text-sm font-semibold text-wine">상황별 이용 안내</p>
        <h1 className="mt-3 text-balance font-editorial text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
          {GUIDE_TITLE}
        </h1>
        <p className="mt-5 text-base leading-7 text-content-secondary sm:text-lg sm:leading-8">
          {GUIDE_DESCRIPTION}
        </p>
      </header>

      <section
        id="lost-now"
        aria-labelledby="lost-now-title"
        className="mt-16 scroll-mt-24"
      >
        <div className="max-w-[46rem]">
          <p className="text-sm font-semibold text-wine">파인드마이펫에서 할 수 있는 일</p>
          <h2
            id="lost-now-title"
            className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-ink"
          >
            반려동물을 잃어버렸을 때, 지금 할 일
          </h2>
          <p className="mt-4 text-base leading-7 text-content-secondary">
            관할 지자체와 동물보호센터에 유실 사실을 먼저 알린 뒤, 아래 기능을 상황에 맞게
            이용하세요.
          </p>

          <ul aria-label="실종 직후 주요 행동" className="mt-6 grid gap-3 sm:grid-cols-3">
            {GUIDE_PRIMARY_ACTIONS.map((action) => (
              <li key={action.href}>
                <Link
                  href={action.href}
                  className="inline-flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface-paper px-4 py-3 font-semibold text-ink hover:border-forest hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
                >
                  {action.label}
                  <ArrowRight aria-hidden className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 max-w-[46rem]">
          <LostGuideSteps mode="summary" />
        </div>
      </section>

      <section
        id="guide-list"
        aria-labelledby="guide-list-title"
        className="mt-20 scroll-mt-24"
      >
        <div className="max-w-[46rem]">
          <p className="text-sm font-semibold text-wine">상황을 골라 읽기</p>
          <h2
            id="guide-list-title"
            className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-ink"
          >
            안내 글 모아보기
          </h2>
          <p className="mt-4 text-base leading-7 text-content-secondary">
            지금 겪고 있는 상황과 가장 가까운 안내부터 차분히 확인하세요.
          </p>
        </div>

        <ul className="mt-8 grid gap-5 md:grid-cols-2">
          {GUIDE_CATALOG.map((guide) => (
            <GuideCard key={guide.id} guide={guide} />
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="official-sources-title"
        className="mt-20 max-w-[46rem] rounded-3xl border border-border bg-surface-paper p-6 sm:p-8"
      >
        <h2 id="official-sources-title" className="font-editorial text-2xl font-semibold text-ink">
          공식 확인처
        </h2>
        <p className="mt-3 text-base leading-7 text-content-secondary">
          지역별 절차와 현재 보호 상태는 아래 기관에서 다시 확인해 주세요.
        </p>
        <ul className="mt-5 space-y-2">
          {officialSources.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
              >
                {source.label}
                <ArrowUpRight aria-hidden className="size-4 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm leading-6 text-content-muted">
          마지막 검토일{" "}
          <time dateTime={REVIEWED_AT}>{formatReviewedDate(REVIEWED_AT)}</time>
        </p>
      </section>

      <aside className="mt-8 max-w-[46rem] border-l-2 border-clay pl-5">
        <p className="text-base leading-7 text-content-secondary">
          보호 공고 기간, 반환 비용, 동물등록이 궁금하다면{" "}
          <Link
            href="/faq"
            className="inline-flex min-h-11 items-center font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            자주 묻는 질문
          </Link>
          을 확인하세요.
        </p>
      </aside>
    </main>
  );
}
