import Link from "next/link";

// This release uses the legacy API, which cannot perform an FMP-only withdrawal.
// The scoped flow and revised policy ship separately after the notice period.
export default function WithdrawSection() {
  return (
    <section aria-labelledby="withdraw-title" className="w-full space-y-3 border-t pt-6">
      <h2 id="withdraw-title" className="text-base font-semibold">파인드마이펫 회원 탈퇴</h2>
      <p className="text-sm leading-relaxed text-content-secondary">
        현재 마이페이지에서 탈퇴를 완료할 수 없어 문의로 접수하고 있어요.
        문의처에 ‘파인드마이펫 회원 탈퇴 요청’이라고 적어 보내 주세요.
        게시글 삭제만 원하시면 그 내용을 적어 주세요.
      </p>
      <p className="text-sm leading-relaxed text-content-secondary">
        비밀번호, 인증번호, 신분증은 보내지 마세요. 문의를 보내면 본인 확인을 거쳐 처리하며,
        접수만으로 계정이나 게시글이 삭제되지는 않아요.
      </p>
      <div className="flex flex-wrap gap-4 text-sm underline underline-offset-4">
        <Link href="/privacy#officer">회원 탈퇴 문의처 보기</Link>
        <Link href="/notice/fmp-policy">약관 및 개인정보 처리방침 개정 안내</Link>
      </div>
    </section>
  );
}
