import type { Metadata } from "next";
import Link from "next/link";
import FlyerStandaloneClient from "./FlyerStandaloneClient";

const SITE_DOMAIN = "https://findmypet.platformholder.site";
const PAGE_URL = `${SITE_DOMAIN}/flyer`;
const TITLE = "실종동물 전단지 만들기 — 가입 없이 바로 인쇄";
const DESC =
  "반려동물이 실종됐을 때 회원가입이나 게시글 등록 없이 바로 전단지를 만들어 인쇄·PDF 저장할 수 있습니다. 사진과 연락처를 넣고 A4로 출력하세요.";

export const metadata: Metadata = {
  title: `${TITLE} | 파인드마이펫`,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    images: ["/og.jpg"],
  },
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

/**
 * 전단지 만들기 진입 페이지.
 *
 * 폼 자체는 client 컴포넌트로 분리하고 이 파일은 서버 컴포넌트로 남겨 metadata 와 안내 문구를
 * 크롤러에 노출한다 — "실종동물 전단지 양식" 류 검색이 실제로 있는 질의라 색인 대상이다.
 *
 * 하단 안내는 게시글을 등록하면 무엇이 더 좋아지는지(QR 이 사진·목격 제보가 있는 상세 페이지로
 * 연결됨)를 설명하고 /register 로 보낸다. 로그인도, 게시글도 없는 사람이 대상이므로 로그인이
 * 필요한 /profile(마이페이지) 로 보내지 않는다 — 그건 이 사람에게는 막다른 길이다.
 */
export default function FlyerPage() {
  return (
    <main>
      <FlyerStandaloneClient />
      <section className="mx-auto w-full max-w-2xl px-4 pb-12 text-sm text-content-secondary">
        <h2 className="font-semibold text-content-primary">전단지를 붙인 다음엔?</h2>
        <p className="mt-2 leading-relaxed">
          여기서 만든 전단지의 QR 코드는 오픈채팅으로 연결돼요. 실종 소식을{" "}
          <Link href="/register" className="underline">
            게시글로도 등록
          </Link>
          한 뒤 내 실종 글에서 새 전단지를 만들면 QR 코드가 해당 글의 공개 상세 화면으로 연결돼요.
          이미 인쇄한 전단지의 연결 주소는 바뀌지 않아요.
        </p>
        <p className="mt-3 leading-relaxed">
          전단지를 붙인 뒤에는{" "}
          <Link href="/guide" className="underline">
            실종 대응 가이드
          </Link>
          에서 동물병원과 보호소에 문의하는 방법도 확인하세요.
        </p>
      </section>
    </main>
  );
}
