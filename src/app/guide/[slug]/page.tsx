import type { Metadata } from "next";
import Link from "next/link";
import { serializeJsonLd } from "@/lib/jsonLd";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { GuideSlug } from "@/content/contentTypes";
import { LOST_GUIDE_STEPS } from "@/content/lostGuide";
import { getAllGuides, getGuideBySlug } from "@/lib/parseGuide";
import { GuideMDX } from "../_components/GuideMDX";
import { LostGuideSteps } from "../_components/LostGuideSteps";

const SITE_DOMAIN = "https://findmypet.platformholder.site";

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export function generateStaticParams(): { slug: GuideSlug }[] {
  return getAllGuides().map(({ slug }) => ({ slug }));
}

export const dynamicParams = false;

type GuidePageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const guide = getGuideBySlug((await params).slug);
  if (!guide) notFound();

  const canonical = `${SITE_DOMAIN}/guide/${guide.slug}`;
  return {
    title: `${guide.title} | 파인드마이펫`,
    description: guide.description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      siteName: "파인드마이펫",
      locale: "ko_KR",
      url: canonical,
      title: guide.title,
      description: guide.description,
      publishedTime: guide.publishedAt,
      modifiedTime: guide.updatedAt,
      images: guide.thumbnail
        ? [{ url: guide.thumbnail, alt: guide.thumbnailAlt }]
        : [{ url: "/og.jpg", width: 1200, height: 630, alt: "파인드마이펫" }],
    },
    twitter: {
      card: "summary_large_image",
      title: guide.title,
      description: guide.description,
      images: [guide.thumbnail ?? "/og.jpg"],
    },
  };
}

export default async function GuideDetailPage({ params }: GuidePageProps) {
  const guide = getGuideBySlug((await params).slug);
  if (!guide) notFound();

  const canonical = `${SITE_DOMAIN}/guide/${guide.slug}`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    url: canonical,
    mainEntityOfPage: canonical,
    inLanguage: "ko-KR",
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    citation: guide.sourceLinks.map(({ url }) => url),
    image: guide.thumbnail
      ? [new URL(guide.thumbnail, SITE_DOMAIN).toString()]
      : undefined,
  };
  const howToJsonLd =
    guide.slug === "lost-dog"
      ? {
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: guide.title,
          description: guide.description,
          inLanguage: "ko-KR",
          step: LOST_GUIDE_STEPS.map((step, index) => ({
            "@type": "HowToStep",
            position: index + 1,
            name: step.title,
            text: step.detail,
            url: `${canonical}#${step.id}`,
          })),
        }
      : null;

  return (
    <main className="pt-12 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(articleJsonLd),
        }}
      />
      {howToJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(howToJsonLd),
          }}
        />
      ) : null}

      <article className="max-w-[46rem]">
        <Link
          href="/guide#guide-list"
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
        >
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          안내 글 모아보기
        </Link>

        <header className="mt-8 border-b border-border pb-8">
          <p className="text-sm font-semibold text-wine">상황별 이용 안내</p>
          <h1 className="mt-3 text-balance font-editorial text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            {guide.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-content-secondary">
            {guide.subtitle}
          </p>
          <p className="mt-3 text-base leading-7 text-content-secondary">
            {guide.description}
          </p>
          <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm leading-6 text-content-muted">
            <div className="flex gap-2">
              <dt>발행일</dt>
              <dd>
                <time dateTime={guide.publishedAt}>
                  {formatDate(guide.publishedAt)}
                </time>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt>수정일</dt>
              <dd>
                <time dateTime={guide.updatedAt}>
                  {formatDate(guide.updatedAt)}
                </time>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt>검토일</dt>
              <dd>
                <time dateTime={guide.reviewedAt}>
                  {formatDate(guide.reviewedAt)}
                </time>
              </dd>
            </div>
          </dl>
        </header>

        {guide.slug === "lost-dog" ? (
          <section aria-labelledby="lost-guide-steps-title" className="mt-12">
            <h2
              id="lost-guide-steps-title"
              className="font-editorial text-2xl font-semibold text-ink"
            >
              실종 직후 확인할 순서
            </h2>
            <p className="mt-4 text-base leading-7 text-content-secondary">
              관할 기관에 유실 사실을 알린 뒤 보호 공고와 공개 소식을 확인하고,
              다시 만난 뒤 소식을 종료하는 순서까지 살펴보세요.
            </p>
            <div className="mt-6">
              <LostGuideSteps mode="detail" />
            </div>
          </section>
        ) : null}

        <div className="text-content-secondary">
          <GuideMDX source={guide.content} />
        </div>

        <footer className="mt-16 rounded-3xl border border-border bg-surface-paper p-6 sm:p-8">
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            공식 확인처
          </h2>
          <p className="mt-3 text-base leading-7 text-content-secondary">
            안내 내용과 지역별 최신 절차는 아래 공식 출처에서 다시 확인해
            주세요.
          </p>
          <ul className="mt-5 space-y-2">
            {guide.sourceLinks.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
                >
                  {source.label}
                  <ArrowUpRight aria-hidden className="size-4 shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </footer>
      </article>
    </main>
  );
}
