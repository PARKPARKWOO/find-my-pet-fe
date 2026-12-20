import { serializeJsonLd } from "@/lib/jsonLd";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  decodeParam,
  fetchAbandonedByRegion,
  fetchSigunguList,
  regionPath,
  resolveSido,
  SITE_DOMAIN,
} from "@/lib/region";
import { formatKindLabel } from "@/lib/animalType";
import RegionUnavailable from "../RegionUnavailable";

export const revalidate = 3_600;

interface Props {
  params: Promise<{ sido: string }>;
}

export async function generateMetadata({ params: routeParams }: Props): Promise<Metadata> {
  const params = await routeParams;
  const sidoName = decodeParam(params.sido);
  const url = `${SITE_DOMAIN}${regionPath(sidoName)}`;
  const title = `${sidoName} 유기동물 보호 공고`;
  const desc = `${sidoName} 시군구별 유기동물 보호 공고 모음. 보호소에 입소한 아이들을 확인하고 잃어버린 반려동물을 찾아보세요.`;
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

export default async function SidoPage({ params: routeParams }: Props) {
  const params = await routeParams;
  const sidoName = decodeParam(params.sido);
  const sido = await resolveSido(sidoName).catch(() => undefined);
  if (sido === undefined) return <RegionUnavailable />;
  if (!sido) notFound();

  const data = await Promise.all([
    fetchSigunguList(sido.orgCd),
    fetchAbandonedByRegion({ uprCd: sido.orgCd, numOfRows: 6 }),
  ]).catch(() => null);
  if (!data) return <RegionUnavailable />;
  const [sigunguList, page] = data;

  const url = `${SITE_DOMAIN}${regionPath(sidoName)}`;
  const breadcrumbJsonLd = {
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
      { "@type": "ListItem", position: 3, name: sidoName, item: url },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <nav className="text-xs text-muted-foreground">
        <Link href="/abandonment/region" className="underline">
          지역별 보호 공고
        </Link>{" "}
        / {sidoName}
      </nav>
      <h1 className="mt-2 text-2xl font-bold">{sidoName} 유기동물 보호 공고</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        국가동물보호정보시스템 데이터 기준으로 {sidoName}에서 진행 중인 보호 공고는{" "}
        {page.totalCount.toLocaleString("ko-KR")}건입니다. 시군구를 선택하면 해당 지역 공고와
        보호소에 확인하는 방법을 볼 수 있습니다.
      </p>

      <h2 id="districts" className="mt-6 scroll-mt-24 font-semibold">시군구 선택</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {sigunguList.map((sgg) => (
          <li key={sgg.orgCd}>
            <Link
              href={regionPath(sidoName, sgg.orgdownNm)}
              className="block rounded-md border px-3 py-2 text-center text-sm hover:bg-accent"
            >
              {sgg.orgdownNm}
            </Link>
          </li>
        ))}
      </ul>

      {page.contents.length === 0 ? (
        <p className="mt-6 text-sm">
          새 공고가 늦게 반영될 수 있어요.{" "}
          <Link href="/faq#shelter-check" className="underline">보호소에 확인하는 방법</Link>
          을 살펴보세요.
        </p>
      ) : (
        <section className="mt-10">
          <h2 className="font-semibold">{sidoName} 최근 공고</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                      alt={formatKindLabel(item.kindCd) ?? "보호 공고 동물"}
                      className="h-28 w-full object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="p-2 text-xs">
                    <div className="font-medium">
                      {formatKindLabel(item.kindCd) ?? "구조동물"}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-muted-foreground">
                      {item.happenPlace ?? item.careNm ?? ""}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
