import type { Metadata } from "next";
import { SessionBoundary } from "@/app/_components/auth/SessionBoundary";

/** 로그인 사용자 개인 알림함 — 색인 대상 아님. 루트 canonical(홈) 상속 버그 수정. */
export const metadata: Metadata = {
  title: "알림 | 파인드마이펫",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://findmypet.platformholder.site/notifications" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionBoundary>{children}</SessionBoundary>;
}
