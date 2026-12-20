import { serializeJsonLd } from "@/lib/jsonLd";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  decodeParam,
  extractShelters,
  fetchAbandonedByRegion,
  regionPath,
  resolveSido,
  resolveSigungu,
  SITE_DOMAIN,
} from "@/lib/region";
import { formatDate } from "@/lib/utils";
import { formatKindLabel } from "@/lib/animalType";
import RegionUnavailable from "../../RegionUnavailable";

export const revalidate = 1_800;

interface Props {
  params: Promise<{ sido: string; sigungu: string }>;
}

export async function generateMetadata({ params: routeParams }: Props): Promise<Metadata> {
  const params = await routeParams;
  const sidoName = decodeParam(params.sido);
  const sigunguName = decodeParam(params.sigungu);
  const url = `${SITE_DOMAIN}${regionPath(sidoName, sigunguName)}`;
  const title = `${sigunguName} 유기동물 보호 공고 — ${sidoName}`;
  const desc = `${sidoName} ${sigunguName} 유기동물 보호 공고와 보호소 문의 방법을 확인하고, 인접 지역의 공고도 함께 살펴보세요.`;
  return {
    title: `${title} | 파인드마이펫`,
    description: desc,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: "파인드마이펫",
      locale: "ko_KR",
      title,
      description: desc,
      images: [{ url: "/og.jpg", width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function SigunguPage({ params: routeParams }: Props) {
  const params = await routeParams;
  const sidoName = decodeParam(params.sido);
  const sigunguName = decodeParam(params.sigungu);

  const sido = await resolveSido(sidoName).catch(() => undefined);
  if (sido === undefined) return <RegionUnavailable />;
  if (!sido) notFound();
  const sigungu = await resolveSigungu(sido.orgCd, sigunguName).catch(() => undefined);
  if (sigungu === undefined) return <RegionUnavailable />;
  if (!sigungu) notFound();

  const page = await fetchAbandonedByRegion({
    uprCd: sido.orgCd,
    orgCd: sigungu.orgCd,
    numOfRows: 24,
  }).catch(() => null);
  if (!page) return <RegionUnavailable />;
  const shelters = extractShelters(page.contents);
  const url = `${SITE_DOMAIN}${regionPath(sidoName, sigunguName)}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "홈", item: SITE_DOMAIN },
        {
          "@type": "ListItem",
          position: 2,
          name: "지역별 보호 공고",
          item: `${SITE_DOMAIN}/abandonment/region`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: sidoName,
          item: `${SITE_DOMAIN}${regionPath(sidoName)}`,
        },
        { "@type": "ListItem", position: 4, name: sigunguName, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${sigunguName} 유기동물 보호 공고`,
      description: `${sidoName} ${sigunguName} 공고 진행 중인 유기동물 ${page.totalCount}건`,
      url,
      inLanguage: "ko-KR",
      isPartOf: { "@type": "WebSite", name: "파인드마이펫", url: SITE_DOMAIN },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: page.contents.length,
        itemListElement: page.contents.map((item, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: formatKindLabel(item.kindCd) ?? "구조동물",
          url: `${SITE_DOMAIN}/abandonment/${item.desertionNo}`,
        })),
      },
    },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <nav className="text-xs text-muted-foreground">
        <Link href="/abandonment/region" className="underline">
          지역별 보호 공고
        </Link>{" "}
        /{" "}
        <Link href={regionPath(sidoName)} className="underline">
          {sidoName}
        </Link>{" "}
        / {sigunguName}
      </nav>
      <h1 className="mt-2 text-2xl font-bold">
        {sigunguName} 유기동물 보호 공고
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        국가동물보호정보시스템 데이터 기준으로 {sidoName} {sigunguName}에서 진행 중인 보호 공고는{" "}
        <strong>{page.totalCount.toLocaleString("ko-KR")}건</strong>입니다.
        새 공고와 상태 변경이 늦게 반영될 수 있으니 현재 상태는 보호소에 직접 확인하세요.
      </p>

      {page.contents.length === 0 ? (
        <section className="mt-8 rounded-lg border p-5">
          <h2 className="font-semibold">{sigunguName}에 진행 중인 공고가 없을 때</h2>
          <p className="mt-2 text-sm text-content-secondary">
            실종 장소와 시각, 최근 사진과 눈에 띄는 특징을 준비해 보호센터에 문의하세요.
            인접한 시군구에 인계됐을 가능성도 함께 확인하세요.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5 text-sm">
            <Link href={`${regionPath(sidoName)}#districts`} className="inline-flex min-h-11 items-center underline">
              {sidoName} 전체 공고와 다른 시군구 보기
            </Link>
            <a
              href="https://www.animal.go.kr/front/awtis/institution/institutionList.do?menuNo=1000000059"
              className="inline-flex min-h-11 items-center underline"
            >
              동물보호센터 연락처 찾기
            </a>
          </div>
        </section>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {page.contents.map((item) => (
            <li key={item.desertionNo}>
              <Link
                href={`/abandonment/${item.desertionNo}`}
                className="block overflow-hidden rounded-lg border hover:bg-accent"
              >
                {item.popfile && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.popfile}
                    alt={`${sigunguName} 보호 공고 ${formatKindLabel(item.kindCd) ?? "동물"}`}
                    className="h-32 w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="p-2 text-xs">
                  <div className="font-medium">
                    {formatKindLabel(item.kindCd) ?? "구조동물"}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-muted-foreground">
                    {item.happenPlace ?? ""}
                  </div>
                  {item.happenDt && (
                    <div className="mt-0.5 text-muted-foreground">
                      발견 {formatDate(item.happenDt)}
                    </div>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {shelters.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold">{sigunguName} 공고에 나온 보호소</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {shelters.map((s) => (
              <li key={s.name} className="rounded-md border p-3">
                <div className="font-medium">{s.name}</div>
                {s.addr && <div className="text-muted-foreground">{s.addr}</div>}
                {s.tel && (
                  <a href={`tel:${s.tel}`} className="text-muted-foreground underline">
                    {s.tel}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 rounded-lg border bg-muted/40 p-4 text-sm">
        <h2 className="font-semibold">
          {sigunguName}에서 반려동물을 잃어버리셨나요?
        </h2>
        <p className="mt-1 text-muted-foreground">
          관할 지자체나 동물보호센터에 유실 사실을 먼저 알리세요.{" "}
          <Link href="/guide" className="underline">
            실종동물 찾는 법
          </Link>{" "}
          과{" "}
          <Link href="/faq#shelter-check" className="underline">
            보호소에 확인하는 방법
          </Link>
          을 살펴보고, 이웃에게도 알리려면{" "}
          <Link href="/register" className="underline">
            실종 소식을 등록하세요
          </Link>.
        </p>
      </section>
    </main>
  );
}
