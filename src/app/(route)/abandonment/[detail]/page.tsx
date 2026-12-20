import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  SHELTER_HEADER,
  fetchShelterDetail,
  readShelterResult,
} from "@/lib/abandonmentDetail";
import { serializeJsonLd } from "@/lib/jsonLd";
import { Button } from "@/app/_components/ui/button";
import { formatDate } from "@/lib/utils";
import {
  formatYyyyMmDdKo,
  happenDtToDate,
  isNoticeClosed,
  resolveDisplayedNoticeEdt,
} from "@/lib/abandonment";
import { formatKindLabel } from "@/lib/animalType";
import AbandonmentMaps, { ShelterMap } from "./AbandonmentMaps";
import ShareButtons from "@/app/_components/share/ShareButtons";
import ClosedNoticeBanner from "@/app/_components/abandonment/ClosedNoticeBanner";

const SITE_DOMAIN = "https://findmypet.platformholder.site";

type Props = { params: Promise<{ detail: string }> };

const getDetail = cache(async (id: string) => {
  const value = (await headers()).get(SHELTER_HEADER);
  const result = readShelterResult(id, value) ?? await fetchShelterDetail(id);
  if (result.state === "missing") notFound();
  return result;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { detail } = await params;
  const result = await getDetail(detail);
  const url = `${SITE_DOMAIN}/abandonment/${encodeURIComponent(detail)}`;
  if (result.state === "unavailable") {
    return {
      title: "보호 공고 | 파인드마이펫",
      description: "전국 보호소 유기동물 보호 공고 정보",
      alternates: { canonical: url },
    };
  }
  const { pet } = result;
  // 공고 종료가 확인된 경우에만 공개 상세의 검색 노출을 중단한다.
  const closed = isNoticeClosed(pet);
  const kind = formatKindLabel(pet.kindCd) ?? "구조동물";
  const place = pet.happenPlace ?? pet.careAddr ?? "";
  const displayedNoticeEdt = resolveDisplayedNoticeEdt(pet);
  const endedOn = formatYyyyMmDdKo(displayedNoticeEdt);
  const title = closed
    ? `${kind} - ${place} 공고 종료 | 파인드마이펫`
    : `${kind} - ${place} 보호중 | 파인드마이펫`;
  const sex =
    pet.sexCd === "M" ? "수컷" : pet.sexCd === "F" ? "암컷" : "성별 미상";
  const description = closed
    ? (
        `${pet.careNm ?? "보호소"} 공고가 종료된 ${kind}. ` +
        `${endedOn ? `표시된 공고 종료일: ${endedOn}. ` : ""}` +
        `현재 상태는 보호소에 직접 확인이 필요합니다. ${sex}, ${pet.age ?? "나이미상"}.` +
        ` 발견: ${place}, ${pet.happenDt ? formatDate(pet.happenDt) : ""}.`
      ).slice(0, 160)
    : (
        `${pet.careNm ?? "보호소"} 에서 보호중인 ${kind}. ${sex}, ${pet.age ?? "나이미상"}, ${pet.weight ?? "체중미상"}.` +
        ` 발견: ${place}, ${pet.happenDt ? formatDate(pet.happenDt) : ""}. ${pet.specialMark ?? ""}`
      ).slice(0, 160);
  const ogImage = pet.popfile ?? pet.filename;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title,
      description,
      siteName: "파인드마이펫",
      locale: "ko_KR",
      images: ogImage
        ? [{ url: ogImage, width: 1200, height: 630, alt: kind }]
        : undefined,
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
    ...(closed ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function AbandonmentDetailPage({ params }: Props) {
  const { detail } = await params;
  const result = await getDetail(detail);
  if (result.state === "unavailable") {
    return (
      <main className="mx-auto max-w-2xl py-20 text-center">
        <h1 className="mb-2 text-xl font-bold">보호 공고를 불러오지 못했어요</h1>
        <p className="mb-6 text-sm text-content-muted">잠시 후 다시 시도해 주세요.</p>
        <a href={`/abandonment/${encodeURIComponent(detail)}`} className="mr-6 underline">다시 시도</a>
        <Link href="/abandonment" className="underline">보호 공고 목록</Link>
      </main>
    );
  }

  const { pet } = result;
  const closed = isNoticeClosed(pet);
  const kind = formatKindLabel(pet.kindCd) ?? "구조동물";
  const displayedNoticeEdt = resolveDisplayedNoticeEdt(pet);
  const endedOn = formatYyyyMmDdKo(displayedNoticeEdt);
  const noticeStart = happenDtToDate(pet.noticeSdt) ?? happenDtToDate(pet.happenDt);
  const noticeEnd = happenDtToDate(displayedNoticeEdt);

  /**
   * 상태를 지어내지 않는다. 우리가 아는 건 공고기간(`noticeSdt`~`noticeEdt`)뿐이므로
   * schema.org `Article.expires`("콘텐츠가 만료돼 더 이상 유효하지 않은 날짜")로만 표현한다.
   * headline 에 "보호중" 을 무조건 박아 넣던 예전 코드는 종료된 공고에 현재형 사실을 단언했다.
   */
  const ldJson = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: closed ? `${kind} 보호 공고 (공고 종료)` : `${kind} 보호중`,
    description: pet.specialMark ?? "",
    image: pet.popfile ? [pet.popfile] : [],
    inLanguage: "ko-KR",
    ...(noticeStart ? { datePublished: noticeStart.toISOString() } : {}),
    ...(noticeEnd ? { expires: noticeEnd.toISOString() } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(ldJson) }}
      />
      <div className="w-full h-full mb-[100px]">
        <div className="w-full flex justify-between mb-[50px]">
          <Link href="/">
            <Button size="icon">
              <ArrowLeft aria-hidden="true" />
              <span className="sr-only">홈으로</span>
            </Button>
          </Link>
        </div>

        {closed && (
          <div className="mb-4">
            <ClosedNoticeBanner
              noticeEdt={displayedNoticeEdt}
              processState={pet.processState}
              careNm={pet.careNm}
              careTel={pet.careTel}
            />
          </div>
        )}

        <div className="mb-4">
          <ShareButtons
            contentType="ABANDONED"
            title={
              closed
                ? `${kind} — ${pet.careNm ?? "보호소"} 공고 종료`
                : `${kind} — ${pet.careNm ?? "보호소"}에서 보호중`
            }
            description={`발견: ${pet.happenPlace ?? ""}${pet.happenDt ? ` (${formatDate(pet.happenDt)})` : ""}. ${pet.specialMark ?? ""}`}
            url={`${SITE_DOMAIN}/abandonment/${encodeURIComponent(detail)}`}
            imageUrl={pet.popfile ?? pet.filename}
          />
        </div>

        <div className="flex flex-col w-full h-full gap-10">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-10">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-surface-canvas">
              {pet.filename ? (
                <Image
                  src={pet.filename}
                  fill
                  sizes="(min-width: 1024px) 26rem, 100vw"
                  alt={`${kind} - ${pet.happenPlace ?? ""} ${closed ? "공고 종료" : "보호중"}`}
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-content-muted text-sm">
                  사진 없음
                </div>
              )}
              <span
                className={`absolute left-4 top-4 rounded-full px-3 py-1 text-sm font-bold text-content-inverse ${closed ? "bg-state-archived" : "bg-state-found"}`}
              >
                {closed ? "공고 종료" : "보호 중"}
              </span>
            </div>
            <div className="flex flex-col">
              <h1 className="text-2xl font-extrabold tracking-tight text-content-primary sm:text-3xl">
                {kind}
              </h1>
              {pet.careNm && !closed && (
                <p className="mt-1.5 text-content-secondary">{pet.careNm}에서 보호하고 있어요</p>
              )}
              <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4">
                <DetailFact label="품종" value={kind} />
                <DetailFact label="성별" value={formatSexLabel(pet.sexCd)} />
                <DetailFact label="나이" value={formatAgeLabel(pet.age)} />
                <DetailFact label="체중" value={formatWeightLabel(pet.weight)} />
              </dl>
              {pet.careTel && !closed && (
                <a
                  href={`tel:${pet.careTel}`}
                  className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-action-primary px-6 font-semibold text-content-inverse transition-colors hover:bg-forest-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2 lg:w-auto lg:px-8"
                >
                  보호소에 전화하기
                </a>
              )}
            </div>
          </div>

          {pet.specialMark && (
            <div className="w-full rounded-xl border border-forest/20 bg-forest/5 flex justify-start items-center px-4 py-3 text-sm text-content-primary">
              {pet.specialMark}
            </div>
          )}

          <div className="w-full flex flex-col rounded-xl border border-border bg-surface-raised p-4">
            <h2 className="text-lg font-bold tracking-tight text-content-primary mb-3">발견 정보</h2>
            <div className="grid grid-cols-2 w-full gap-4 text-sm">
              <div>
                <h3 className="font-semibold text-xs text-content-muted">발견 위치</h3>
                <span>{pet.happenPlace ?? "-"}</span>
              </div>
              <div>
                <h3 className="font-semibold text-xs text-content-muted">발견 일시</h3>
                <span>{pet.happenDt ? formatDate(pet.happenDt) : "-"}</span>
              </div>
            </div>
            {pet.happenPlace && <AbandonmentMaps happenPlace={pet.happenPlace} careAddr={pet.careAddr ?? ""} />}
          </div>

          <div className="w-full flex flex-col rounded-xl border border-border bg-surface-raised p-4">
            <h2 className="text-lg font-bold tracking-tight text-content-primary mb-3">보호소 정보</h2>
            <div className="grid grid-cols-2 w-full gap-4 text-sm">
              <div>
                <h3 className="font-semibold text-xs text-content-muted">보호소</h3>
                <span>{pet.careNm ?? "-"}</span>
              </div>
              <div>
                <h3 className="font-semibold text-xs text-content-muted">주소</h3>
                <span>{pet.careAddr ?? "-"}</span>
              </div>
              <div>
                <h3 className="font-semibold text-xs text-content-muted">연락처</h3>
                {pet.careTel ? (
                  <a href={`tel:${pet.careTel}`} className="underline">
                    {pet.careTel}
                  </a>
                ) : (
                  <span>-</span>
                )}
              </div>
              <div>
                <h3 className="font-semibold text-xs text-content-muted">상태</h3>
                {/* 공공데이터 원본값은 위조하지 않고 그대로 둔다. 백엔드가 판정한 CLOSED 공고는
                    별도 보조 표기로 덧붙이되 기간 경과나 동물의 현재 상태를 추론하지 않는다. */}
                <span>{pet.processState ?? "-"}</span>
                {closed && (
                  <span className="block text-xs text-waiting">
                    공고 종료{endedOn ? ` · 표시된 공고 종료일 ${endedOn}` : ""} · 현재 상태는 보호소 확인 필요
                  </span>
                )}
              </div>
            </div>
            {pet.careAddr && <ShelterMap careAddr={pet.careAddr} />}
          </div>

          <div className="border-t border-border pt-6 text-center text-sm text-content-secondary">
            {/* "강아지/고양이" 로 한정하면 그 외 반려동물 공고가 배제된다. */}
            <p className="mb-3">혹시 우리 아이 같으신가요?</p>
            <Link href="/register">
              <Button>실종 게시글 작성하기</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function DetailFact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-content-muted">{label}</dt>
      <dd className="mt-1 text-base font-medium text-content-primary">{value ?? "-"}</dd>
    </div>
  );
}

function formatSexLabel(sexCd: string | null | undefined): string | null {
  if (!sexCd) return null;
  return { M: "수컷", F: "암컷", Q: "성별 미상" }[sexCd] ?? sexCd;
}

function formatAgeLabel(age: string | null | undefined): string | null {
  return age ? age.replace("(년생)", "년생").trim() : null;
}

function formatWeightLabel(weight: string | null | undefined): string | null {
  return weight ? weight.replace(/\(?kg\)?/i, "kg").trim() : null;
}
