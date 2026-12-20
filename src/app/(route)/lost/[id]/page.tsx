import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LOST_HEADER, fetchLostDetail, readLostResult } from "@/lib/lostDetail";
import { serializeJsonLd } from "@/lib/jsonLd";
import LostDetailClient from "./LostDetailClient";

const SITE_DOMAIN = "https://findmypet.platformholder.site";
type Props = { params: Promise<{ id: string }> };

const getDetail = cache(async (id: string) => {
  const value = (await headers()).get(LOST_HEADER);
  const result = readLostResult(id, value) ?? await fetchLostDetail(id);
  if (result.state === "missing") notFound();
  return result;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await getDetail(id);
  const url = SITE_DOMAIN + "/lost/" + encodeURIComponent(id);
  if (result.state === "unavailable") {
    return { title: "실종 소식 | 파인드마이펫", alternates: { canonical: url } };
  }
  const { post } = result;
  const status = { FOUND: "찾음", SEEN: "목격", SEARCHING: "실종" }[post.missingAnimalStatus];
  const title = `[${status}] ${post.title} - 파인드마이펫`;
  const description = Array.from(post.description || post.title).slice(0, 160).join("");
  const image = post.image ?? SITE_DOMAIN + "/og.jpg";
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
      images: [{ url: image, alt: post.image ? post.title : "파인드마이펫" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function LostDetailPage({ params }: Props) {
  const { id } = await params;
  const result = await getDetail(id);
  if (result.state === "unavailable") {
    return <main><p>실종 소식을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p></main>;
  }
  const { post } = result;
  // The API gives the time of the incident, not a reliable publication date.
  const ldJson = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    ...(post.image ? { image: [post.image] } : {}),
    inLanguage: "ko-KR",
  };
  return (
    <main className="w-full min-w-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ldJson) }} />
      <LostDetailClient key={id} params={{ id }} summary={post} />
    </main>
  );
}
