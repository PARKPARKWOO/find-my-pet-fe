import type { Metadata } from "next";
import Link from "next/link";
import { RevisionDates } from "./Schedule";

const title = "이용약관 및 개인정보 처리방침 개정 사전 안내";

export const metadata: Metadata = {
  title: title + " | 파인드마이펫",
  description: "실종 글과 전단지의 공개 범위, 회원 탈퇴 시 목격 제보와 사진 등의 처리 기준이 바뀝니다.",
  alternates: { canonical: "https://findmypet.platformholder.site/notice/fmp-policy" },
  robots: { index: false, follow: true },
};

const changes = [
  {
    heading: "실종 글에 표시할 이름과 연락처를 따로 선택합니다",
    text: "현재 약관은 실종 글과 목격 제보를 누구나 볼 수 있다고 안내합니다. 개정 후에는 글을 쓸 때 작성자명과 연락처의 공개 여부를 각각 선택할 수 있습니다. 기본값은 둘 다 공개이며, 찾음으로 바꾸면 연락처를 숨깁니다. 제목이나 사진에 직접 넣은 정보와 동물의 특징 태그는 공개될 수 있습니다.",
  },
  {
    heading: "전단지를 붙인 위치는 처음에는 비공개입니다",
    text: "직접 공개로 바꾸면 수색 중인 글에서 아직 회수하지 않은 전단지의 정확한 부착 위치와 메모를 누구나 지도에서 볼 수 있습니다. 동물의 특징으로 보호 공고를 비교할 때는 후보를 좁히는 용도로만 이용해 주세요.",
  },
  {
    heading: "탈퇴하면 다른 사람의 글에 남긴 내 제보도 삭제합니다",
    text: "본인 글의 내용과 연락처, 전단지 위치와 메모를 지웁니다. 내 목격 제보는 이미 삭제 표시된 것까지 위치와 시각을 포함해 삭제하므로 수색이 재개돼도 다시 보이지 않습니다. 삭제한 내용은 되돌릴 수 없습니다. 단독으로 사용하는 서비스 저장 사진은 즉시 삭제를 예약합니다. 실제 삭제에는 시간이 걸리거나 실패할 수 있고, 공동 사용 사진과 외부 원본, 검색엔진 등의 복사본은 남을 수 있습니다.",
  },
  {
    heading: "다른 서비스의 가입은 유지합니다",
    text: "파인드마이펫 데이터 처리 후 가입 연결을 해제합니다. 다른 가입이 없으면 공통 계정을 비활성화하고 인증과 재가입에 필요한 임시 정보 외의 개인정보를 지체 없이 삭제합니다. 임시 정보는 처리가 끝나는 대로 파기합니다. 카카오 연결은 자동으로 해제되지 않으며 다른 서비스에서 다시 로그인해야 할 수 있습니다.",
  },
  {
    heading: "백업과 문의 기록의 파기 시점을 명시합니다",
    text: "일일 백업은 생성 후 최대 7일간 보관하고 복원할 때는 삭제 및 비공개 요청을 다시 반영한 뒤 공개합니다. 본인 확인 자료는 확인 즉시, 문의 원문과 첨부파일은 처리와 결과 통지가 끝나면 삭제합니다. 이의가 있으면 해결에 필요한 정보만 별도 보관하고 처리 후 즉시 파기합니다.",
  },
];

const linkStyle = "font-medium underline underline-offset-4";

export default function PolicyNotice() {
  return (
    <article className="mx-auto max-w-3xl py-4 leading-7">
      <p className="text-sm font-semibold text-muted-foreground">파인드마이펫 · 사전 공지</p>
      <h1 className="mt-2 text-2xl font-bold leading-snug tracking-tight">{title}</h1>
      <p className="mt-4">
        실종 동물을 찾는 과정에서 누구에게 어떤 정보가 보이는지, 탈퇴하면 내 기록이 어떻게
        처리되는지 분명히 안내하기 위해 약관과 처리방침을 개정합니다.
        시행 전까지 현행 약관과 처리방침이 적용됩니다.
      </p>
      <RevisionDates />
      <nav aria-label="현행 문서와 개정안 비교" className="space-y-2 text-sm">
        <div className="flex flex-wrap gap-x-5">
          <Link className={linkStyle} href="/terms">현행 이용약관</Link>
          <Link className={linkStyle} href="/notice/fmp-policy/terms">이용약관 개정안 전문</Link>
        </div>
        <div className="flex flex-wrap gap-x-5">
          <Link className={linkStyle} href="/privacy">현행 개인정보 처리방침</Link>
          <Link className={linkStyle} href="/notice/fmp-policy/privacy">개인정보 처리방침 개정안 전문</Link>
        </div>
      </nav>
      {changes.map(({ heading, text }) => (
        <section key={heading} className="mt-7">
          <h2 className="text-lg font-semibold">{heading}</h2>
          <p className="mt-2">{text}</p>
        </section>
      ))}
      <section className="mt-8 border-t pt-6">
        <h2 className="text-lg font-semibold">문의와 이용계약 해지</h2>
        <p className="mt-2">
          변경에 동의하지 않으면 서비스 이용을 중단하고 현행 약관 제6조에 따라 해지할 수 있습니다.
          마이페이지에서 직접 탈퇴하기 어렵거나 이의가 있으면{" "}
          <Link className={linkStyle} href="/privacy#officer">개인정보 보호 문의처</Link>로
          요청 사항을 알려 주세요. 비밀번호, 인증 코드, 신분증은 보내지 마세요.
          이메일만으로 계정을 해지하지 않으며 본인 확인 후 처리 결과와 남은 절차를 알려 드립니다.
        </p>
      </section>
    </article>
  );
}
