import type { Metadata } from "next";
import { SessionBoundary } from "@/app/_components/auth/SessionBoundary";

/**
 * 로그인한 사용자 개인 화면 — 검색 색인 대상이 아니다.
 * 루트 레이아웃의 canonical(홈)을 상속받아 "홈의 사본"으로 오인되던 버그 수정:
 * self-canonical + noindex 로 명시한다.
 */
export const metadata: Metadata = {
  title: "마이페이지 | 파인드마이펫",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://findmypet.platformholder.site/profile" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionBoundary><div className="w-full flex">{children}</div></SessionBoundary>;
}
