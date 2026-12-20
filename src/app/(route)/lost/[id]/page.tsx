import { cache } from "react";
import { notFound } from "next/navigation";
import { serializeJsonLd } from "@/lib/jsonLd";
import type { Metadata } from "next";
import { BASE_URL } from "@/app/constant/api";
import LostDetailClient from "./LostDetailClient";

const SITE_DOMAIN = "https://findmypet.platformholder.site";

interface PostDetail {
  title: string;
  description: string;
  place: string;
  imageUrls: Array<{ id: string; image: string }>;
  missingAnimalStatus: "SEARCHING" | "FOUND" | "SEEN";
  time: string;
}

const fetchPost = cache(async (id: string): Promise<PostDetail | null> => {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) notFound();
  try {
    const res = await fetch(BASE_URL + "/post/" + encodeURIComponent(id), {
      cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const post = json?.data;
    if (json?.success !== true || !post || typeof post.title !== "string" ||
        typeof post.description !== "string" || !Array.isArray(post.imageUrls) ||
        !post.imageUrls.every((item: {image?: unknown}) => typeof item?.image === "string")) return null;
    return post;
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await fetchPost(id);
  const url = `${SITE_DOMAIN}/lost/${id}`;
  if (!post) {
    return {
      title: "실종 게시글 | 파인드마이펫",
      description: "실종된 동물의 정보를 확인하고 제보해 주세요.",
      alternates: { canonical: url },
    };
  }
  const statusLabel =
    post.missingAnimalStatus === "FOUND"
      ? "찾음"
      : post.missingAnimalStatus === "SEEN"
        ? "목격"
        : "실종";
  const title = `[${statusLabel}] ${post.title} - 파인드마이펫`;
  const descRaw = (post.description ?? "").trim().replace(/\s+/g, " ");
  const description =
    `${post.place}에서 ${statusLabel}된 반려동물입니다. ${descRaw}`.slice(0, 160);
  const ogImage = post.imageUrls?.[0]?.image;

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
        ? [{ url: ogImage, width: 1200, height: 630, alt: post.title }]
        : undefined,
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function LostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await fetchPost(id);
  // JSON-LD: Article schema 로 검색 색인 풍부화. 본문 인터랙션은 client 컴포넌트가 담당.
  const ldJson = post
    ? {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: post.title,
        description: post.description,
        datePublished: post.time,
        image: post.imageUrls?.map((i) => i.image) ?? [],
        inLanguage: "ko-KR",
      }
    : null;

  return (
    <>
      {ldJson && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(ldJson) }}
        />
      )}
      <LostDetailClient key={id} params={{ id }} />
    </>
  );
}
