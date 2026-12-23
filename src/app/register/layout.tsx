import type { Metadata } from "next";
import { SessionBoundary } from "@/app/_components/auth/SessionBoundary";

// 등록 폼의 noindex를 읽도록 robots.txt에서 접근을 허용한다.
export const metadata: Metadata = {
  title: "실종 소식 등록 | 파인드마이펫",
  description: "실종·목격 소식을 등록하고 이웃과 공유하세요. 작성 전에 연락처와 위치를 확인해 주세요.",
  alternates: { canonical: "https://findmypet.platformholder.site/register" },
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionBoundary draft>{children}</SessionBoundary>;
}
