import { serializeJsonLd } from "@/lib/jsonLd";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchSidoList, regionPath, SITE_DOMAIN } from "@/lib/region";
import RegionUnavailable from "./RegionUnavailable";

export const revalidate = 86_400;

const PAGE_URL = `${SITE_DOMAIN}/abandonment/region`;
const TITLE = "지역별 유기동물 보호 공고 — 전국 시도별 안내";
const DESC =
  "서울·부산·인천 등 전국 시도별 유기동물 보호 공고를 한눈에. 우리 동네 보호소에 들어온 아이들을 지역별로 확인하고, 잃어버린 반려동물을 찾아보세요.";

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
};

export default async function RegionIndexPage() {
  const sidoList = await fetchSidoList().catch(() => null);
  if (!sidoList) return <RegionUnavailable />;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "홈", item: SITE_DOMAIN },
      { "@type": "ListItem", position: 2, name: "지역별 보호 공고", item: PAGE_URL },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <h1 className="text-2xl font-bold">지역별 유기동물 보호 공고</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        시도를 선택하면 국가동물보호정보시스템의 보호 공고를 시군구별로 볼 수 있습니다.
        새 공고가 반영되기까지 시간이 걸릴 수 있으니 실종 지역과 인접 지역의 보호소에도 문의하세요.
      </p>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {sidoList.map((sido) => (
          <li key={sido.orgCd}>
            <Link
              href={regionPath(sido.orgdownNm)}
              className="block rounded-lg border p-4 text-center font-medium hover:bg-accent"
            >
              {sido.orgdownNm}
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-10 rounded-lg border bg-muted/40 p-4 text-sm">
        <h2 className="font-semibold">반려동물을 잃어버리셨나요?</h2>
        <p className="mt-1 text-muted-foreground">
          관할 지자체나 동물보호센터에 유실 사실을 먼저 알리세요. 이후 확인할 사항은{" "}
          <Link href="/guide" className="underline">
            실종동물 찾는 법
          </Link>
          과{" "}
          <Link href="/faq#shelter-check" className="underline">
            보호소에 확인하는 방법
          </Link>
          에 정리돼 있습니다.
        </p>
      </section>
    </main>
  );
}
