import type { Metadata } from "next";
import Link from "next/link";
import { serializeJsonLd } from "@/lib/jsonLd";
import { FAQ_BY_ID, FAQ_ENTRIES, FAQ_GROUPS } from "@/content/faq";

const SITE_DOMAIN = "https://findmypet.platformholder.site";
const PAGE_URL = `${SITE_DOMAIN}/faq`;
const TITLE = "반려동물 실종·보호·입양 자주 묻는 질문";
const DESC =
  "유기동물 보호 공고 기간, 보호소 입소 확인 방법, 동물등록 의무, 유기동물 입양 절차 등 반려동물 실종·보호 제도에 대해 자주 묻는 질문을 정리했습니다.";

export const metadata: Metadata = {
  title: `${TITLE} | 파인드마이펫`,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    url: PAGE_URL,
    siteName: "파인드마이펫",
    locale: "ko_KR",
    title: TITLE,
    description: DESC,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    images: ["/og.jpg"],
  },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  name: TITLE,
  url: PAGE_URL,
  inLanguage: "ko-KR",
  mainEntity: FAQ_ENTRIES.map((entry) => ({
    "@type": "Question",
    name: entry.q,
    acceptedAnswer: { "@type": "Answer", text: entry.a },
  })),
};

function formatReviewedDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export default function FaqPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-12 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(faqJsonLd),
        }}
      />
      <header className="max-w-[46rem]">
        <p className="text-sm font-semibold text-wine">필요한 순간에 확인하세요</p>
        <h1 className="mt-3 text-balance font-editorial text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
          {TITLE}
        </h1>
        <p className="mt-5 text-base leading-7 text-content-secondary sm:text-lg sm:leading-8">
          실종·유기동물 보호 제도와 파인드마이펫 사용에 관한 답을 상황별로 모았습니다.
          실종 직후 단계별 행동 요령은{" "}
          <Link
            href="/guide"
            className="inline-flex min-h-11 items-center font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
          >
            실종동물 찾는 법
          </Link>
          을 참고하세요. 제도 세부 사항은 지자체별로 다를 수 있습니다.
        </p>
      </header>

      <div className="mt-16 space-y-16">
        {FAQ_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`${group.id}-title`}>
            <h2
              id={`${group.id}-title`}
              className="font-editorial text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              {group.title}
            </h2>

            <dl className="mt-6 grid gap-4">
              {group.entryIds.map((entryId) => {
                const entry = FAQ_BY_ID[entryId];

                return (
                  <div
                    id={entry.id}
                    key={entry.id}
                    className="scroll-mt-24 rounded-3xl border border-border bg-surface-paper p-5 shadow-raised sm:p-7"
                  >
                    <dt className="font-editorial text-xl font-semibold leading-7 text-ink">
                      {entry.q}
                    </dt>
                    <dd className="mt-3 text-base leading-7 text-content-secondary">
                      <p>{entry.a}</p>

                      {entry.actionLinks.length > 0 ? (
                        <ul
                          aria-label="관련 안내"
                          className="mt-5 flex flex-wrap gap-x-4 gap-y-2"
                        >
                          {entry.actionLinks.map((action) => (
                            <li key={action.href}>
                              <Link
                                href={action.href}
                                className="inline-flex min-h-11 items-center font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
                              >
                                {action.label} →
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {entry.sourceLinks.length > 0 ? (
                        <div className="mt-5 border-t border-border pt-4">
                          <p className="text-sm font-semibold text-content-primary">
                            공식 확인처
                          </p>
                          <ul className="mt-2 grid gap-1">
                            {entry.sourceLinks.map((source) => (
                              <li key={source.url}>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-11 items-center text-sm font-semibold leading-6 text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
                                >
                                  {source.label} ↗
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <p className="mt-4 text-sm leading-6 text-content-muted">
                        마지막 검토일{" "}
                        <time dateTime={entry.reviewedAt}>
                          {formatReviewedDate(entry.reviewedAt)}
                        </time>
                      </p>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>
    </main>
  );
}
