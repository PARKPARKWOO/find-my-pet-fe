import type { Metadata } from "next";

/**
 * 실종 소식 등록 진입점 — "실종 신고 등록" 검색 유입 가치가 있는 공개 페이지.
 * 루트 canonical(홈) 상속으로 "홈의 사본"으로 오인되던 버그 수정: self-canonical 명시.
 */
export const metadata: Metadata = {
  title: "실종 소식 등록 | 파인드마이펫",
  description: "잃어버린 반려동물의 실종 소식을 등록하고 이웃과 함께 찾아보세요. 사진과 실종 위치를 남기면 주변에 알려드려요.",
  alternates: { canonical: "https://findmypet.platformholder.site/register" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
