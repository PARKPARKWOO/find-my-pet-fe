import type { Metadata } from "next";
import Link from "next/link";
import { effectiveDate, RevisionDates } from "../Schedule";
import {
  LegalBullets as Bullets,
  LegalExternalLink as Ext,
  LegalSection as Section,
  LegalSubHeading,
  LegalTable as Table,
  LegalToc,
} from "@/app/_components/legal/LegalDoc";
import { ADSENSE_CLIENT } from "@/app/_components/ads/adsenseClient";

/**
 * 아직 켜지지 않은 처리를 "현재 하고 있다"고 적으면 그건 이용자를 오인시키는 허위 기재다.
 * 특히 국외 이전 표는 법 §28조의8 고지 항목이라 더 그렇다.
 *
 * 그래서 문서가 **광고 로더와 같은 스위치**를 본다. 이 페이지는 서버 컴포넌트이므로 로더가 읽는
 * 것과 똑같은 env 를 읽을 수 있다 — 코드가 켜지는 순간 문서도 켜지고, 두 번 다시 어긋나지 않는다.
 * (수동으로 문장을 관리하면 반드시 어긋난다. 실제로 발행 직전 검토에서 이 상태로 잡혔다.)
 */
const GA_ENABLED = Boolean(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS);
const ADSENSE_ENABLED = Boolean(ADSENSE_CLIENT);

const SITE_DOMAIN = "https://findmypet.platformholder.site";
const PAGE_URL = `${SITE_DOMAIN}/notice/fmp-policy/privacy`;
const TITLE = "개인정보 처리방침 개정안";
const DESC =
  "파인드마이펫이 수집하는 개인정보 항목, 이용 목적, 보유 기간, 제3자 제공·처리위탁·국외 이전, 광고 쿠키 사용과 거부 방법, 정보주체의 권리 행사 방법을 안내합니다.";

/** 최초 제정일. 개정으로 시행일이 밀려도 "언제부터 있던 방침인가" 는 고정이라 따로 둔다. */
const ENACTED_DATE = "2026년 7월 26일";

export const metadata: Metadata = {
  title: `${TITLE} | 파인드마이펫`,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  robots: { index: false, follow: true },
  openGraph: {
    type: "article",
    url: PAGE_URL,
    siteName: "파인드마이펫",
    locale: "ko_KR",
    title: TITLE,
    description: DESC,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: TITLE }],
  },
};

const TOC = [
  { id: "purpose", label: "제1조 개인정보의 처리 목적" },
  { id: "items", label: "제2조 처리하는 개인정보의 항목" },
  { id: "public", label: "제3조 게시물의 공개 범위와 주의사항" },
  { id: "retention", label: "제4조 개인정보의 보유·이용 기간 및 파기" },
  { id: "third-party", label: "제5조 개인정보의 제3자 제공 및 처리위탁" },
  { id: "overseas", label: "제6조 개인정보의 국외 이전" },
  { id: "cookies", label: "제7조 쿠키 등 자동수집장치와 광고" },
  { id: "rights", label: "제8조 정보주체의 권리와 행사 방법" },
  { id: "children", label: "제9조 만 14세 미만 아동의 개인정보" },
  { id: "safety", label: "제10조 안전성 확보 조치" },
  { id: "automated", label: "제11조 자동화된 결정" },
  { id: "officer", label: "제12조 개인정보 보호책임자 및 문의처" },
  { id: "remedy", label: "제13조 권익침해 구제 방법" },
  { id: "changes", label: "제14조 처리방침의 변경" },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 pb-24">
      <h1 className="text-2xl font-bold">개인정보 처리방침</h1>
      <div className="mt-3 space-y-2 rounded-md border p-3 text-sm font-medium">
        <p>시행 전 개정안입니다. 아래 내용은 시행일부터 적용됩니다.</p>
        <div className="flex flex-wrap gap-x-4 underline underline-offset-2">
          <Link href="/notice/fmp-policy">공지 요약</Link>
          <Link href="/privacy">현행 개인정보 처리방침</Link>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        파인드마이펫(이하 &ldquo;서비스&rdquo;)은 「개인정보 보호법」에 따라 이용자의 개인정보를
        보호하고 이와 관련한 고충을 신속하게 처리하기 위하여 다음과 같이 개인정보 처리방침을
        수립·공개합니다.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        회원 탈퇴와 게시물 삭제에 따른 처리 범위는{" "}
        <Link href="#retention" className="underline underline-offset-2">제4조</Link>에서,
        탈퇴 요청 방법은{" "}
        <Link href="#officer" className="underline underline-offset-2">제12조</Link>에서 확인할 수 있습니다.
      </p>
      <RevisionDates enacted={ENACTED_DATE} />

      <LegalToc items={TOC} />

      <Section id="purpose" no={1} title="개인정보의 처리 목적">
        <p>서비스는 다음의 목적을 위하여 개인정보를 처리합니다.</p>
        <Bullets
          items={[
            "카카오 소셜 로그인을 통한 회원 식별 및 로그인 상태 유지",
            "실종 동물 신고 게시글의 등록·수정·삭제와 작성자 본인 확인",
            "실종 동물 정보와 게시글별 공개 설정에 따른 보호자 연락처 표시 및 목격자와의 연결",
            "목격 제보의 등록과 제보 위치의 지도 표시",
            "실종 지점을 기준으로 한 탐색 반경 및 도보 도달범위 계산",
            "전단지 부착 위치의 기록·관리",
            "즐겨찾기한 게시글의 상태 변경, 목격 제보 등록, 관심 지역의 신규 보호 공고에 대한 서비스 내 알림 발송",
            "공공데이터 기반 유기동물 보호 공고 정보 제공",
            "회원 탈퇴 및 개인정보 관련 문의 접수, 본인 확인, 처리 결과 통지와 이의 처리",
            "장애 복구 및 복원 후 삭제한 데이터의 재노출 방지",
            "서비스 이용 통계 분석 및 광고 게재",
          ]}
        />
      </Section>

      <Section id="items" no={2} title="처리하는 개인정보의 항목">
        <LegalSubHeading>
          1. 회원 가입 시 (카카오 소셜 로그인)
        </LegalSubHeading>
        <p>
          서비스는 별도의 회원가입 양식을 두지 않으며, 카카오 로그인 시 카카오로부터 다음 정보를
          제공받습니다.
        </p>
        <Table
          head={["항목", "구분", "출처 및 비고"]}
          rows={[
            ["카카오 회원번호", "필수", "소셜 계정과 서비스 회원을 연결하기 위한 식별자"],
            [
              "닉네임",
              "필수",
              "게시글·목격 제보의 작성자명으로 저장되며 공개 조건은 제3조를 따릅니다.",
            ],
            [
              "이메일",
              "선택",
              "카카오가 유효성과 인증 여부를 확인한 경우에만 제공됩니다. 그렇지 않은 계정은 빈 값으로 저장됩니다.",
            ],
          ]}
        />
        <p>
          서비스는 카카오로부터 전화번호, 생년월일, 성별, 연령대, 연계정보(CI), 프로필 사진을
          제공받지 않습니다.
        </p>

        <LegalSubHeading>
          2. 서비스 이용 과정에서 이용자가 입력·제공하는 정보
        </LegalSubHeading>
        <Table
          head={["기능", "처리하는 항목", "공개 여부"]}
          rows={[
            [
              "실종 신고 게시글 등록",
              "보호자 휴대전화번호, 실종 장소 주소, 실종 지점 좌표(위도·경도), 실종 시각, 제목과 상세 설명, 동물의 성별, 사례금, 카카오 오픈채팅 주소(선택), 사진 최대 3장",
              "작성자명·연락처는 각각의 공개 설정에 따름(기본값 PUBLIC/PUBLIC). 장소·좌표·시각·사진·설명 등은 전체 공개",
            ],
            [
              "목격 제보",
              "제보 위치(위도·경도), 시각, 메모, 제보자 닉네임과 회원 식별자, 사진 주소가 있는 경우 해당 주소",
              "수색 중인 글에서 삭제되지 않은 제보의 위치·시각과 내용, 닉네임 공개. 회원 식별자는 비공개",
            ],
            [
              "전단지 부착 위치 등록",
              "부착 지점 좌표, 메모, 등록자 식별자",
              "기본 비공개. 이용자가 직접 공개로 전환한 건만 공개",
            ],
            ["즐겨찾기", "회원 식별자, 게시글 식별자", "비공개"],
            [
              "관심 지역 구독",
              "회원 식별자, 시도·시군구 코드, 동물 종류",
              "비공개",
            ],
            [
              "서비스 알림",
              "회원 식별자, 알림 제목·내용·연결 링크",
              "비공개(본인만 조회)",
            ],
          ]}
          minWidth={620}
        />
        <p>
          제목과 상세 설명은 자유 서술 항목이고 사진에도 글자나 식별 정보가 담길 수 있으므로, 위
          표에 없는 링크·개인정보가 포함될 수 있습니다. 공개 게시판이라는 점을 고려하여 필요한
          정보만 입력해 주십시오.
        </p>

        <LegalSubHeading>3. 탈퇴 요청과 문의 처리에 필요한 정보</LegalSubHeading>
        <p>
          회신할 이메일 주소, 문의 내용, 첨부파일과 본인 확인에 필요한 최소한의 정보를 처리합니다.
          처리 중 오류가 있었다면 대략적인 시각과 마지막으로 확인한 단계도 함께 확인합니다.
          보관과 파기 기준은 제4조, 요청 방법은 제12조에서 확인할 수 있습니다.
        </p>

        <LegalSubHeading>4. 자동으로 생성·수집되는 정보</LegalSubHeading>
        <Bullets
          items={[
            "서비스 애플리케이션은 이용자의 IP 주소, 브라우저 정보(User-Agent), 방문 기록을 자체적으로 수집하거나 데이터베이스에 저장하지 않습니다.",
            "다만 서비스가 이용하는 호스팅·네트워크 인프라(제5조의 Vercel 및 자체 운영 게이트웨이)에는 통상적인 접속 로그가 남을 수 있습니다.",
            <span key="b1">
              제7조에 기재한 광고·분석·지도 스크립트는 이용자 브라우저에서 직접 실행되며, 서비스를
              거치지 않고 해당 사업자가 쿠키·광고 식별자·IP 주소·페이지 정보를 수집합니다.
            </span>,
          ]}
        />

        <LegalSubHeading>
          5. 이용자 브라우저에만 저장되는 정보
        </LegalSubHeading>
        <Bullets
          items={[
            "로그인한 이용자의 표시용 프로필(이메일, 닉네임, 권한)을 브라우저 로컬 저장소에 보관합니다. 이 브라우저에서 로그아웃하거나 탈퇴 완료 또는 세션 만료가 확인되면 삭제합니다.",
            "전단지 만들기 화면의 제목, 장소, 시각, 전화번호, 사례금, 설명은 현재 탭의 화면 상태에서만 사용하며 브라우저 저장소에 보관하지 않습니다.",
          ]}
        />
      </Section>

      <Section id="public" no={3} title="게시물의 공개 범위와 주의사항">
        <div className="rounded-lg border border-waiting/40 bg-waiting/10 p-4 text-foreground">
          <p className="font-semibold">작성자명과 연락처는 게시글마다 각각 공개 범위를 선택할 수 있습니다.</p>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            작성자 공개 설정(PUBLIC/ANONYMOUS)과 연락처 공개 설정(PUBLIC/PRIVATE)은 서로
            독립적이며, 새 게시글의 기본값은 PUBLIC/PUBLIC입니다. ANONYMOUS를 선택하면 작성자명은
            모든 이용자에게 &lsquo;익명&rsquo;으로 표시됩니다. PRIVATE 연락처와 FOUND 상태의 연락처는
            공개 API, 화면 DOM, 전화·오픈채팅 연락 CTA에서 제외되며, 해당되는 경우 인증된 작성자
            관리 응답에서만 확인할 수 있습니다.
          </p>
        </div>
        <Bullets
          items={[
            "실종 장소와 정확한 좌표, 실종 시각, 사진, 제목과 상세 설명은 작성자명·연락처 공개 설정과 관계없이 로그인하지 않은 이용자를 포함해 누구나 열람할 수 있습니다.",
            "본문이나 사진에 직접 입력하거나 담은 링크·개인정보는 ANONYMOUS 또는 PRIVATE 설정으로 자동 가려지지 않습니다. 공개가 필요한 정보만 입력해 주십시오.",
            "공개된 게시글은 검색엔진이나 외부 서비스가 수집·복제할 수 있습니다. 공개 설정을 바꾸거나 게시글을 삭제해도 이미 외부에 복제되거나 캐시된 내용은 즉시 회수할 수 없습니다.",
            "수색 중인 글에서는 삭제되지 않은 목격 제보의 위치·시각과 메모, 제보자 닉네임이 공개됩니다. 웹에서 제보할 때는 위치 권한이 필요하며 제보 당시의 좌표를 전송합니다. 제보자가 탈퇴하면 해당 제보를 삭제합니다.",
            "전단지 부착 위치의 공개 설정은 기본적으로 PRIVATE이고, 작성자가 PUBLIC으로 전환할 수 있습니다.",
            "전단지 위치의 정확한 위도·경도와 이용자가 선택적으로 입력한 메모는 삭제되지 않은 부모 게시글이 SEARCHING 상태이고, 삭제되지 않은 전단지의 공개 설정이 PUBLIC이며 부착 상태가 POSTED인 경우에만 누구에게나 공개됩니다.",
            "공개 전단지 위치를 지도에 표시할 때는 외부 지도 SDK를 사용합니다.",
            "부모 게시글 또는 전단지가 삭제되거나, 전단지의 공개 설정이 PRIVATE로 바뀌거나, 부착 상태가 COLLECTED가 되거나, 부모 게시글이 SEEN·PROTECTING·FOUND로 전환되면 해당 전단지 위치는 이후 공개 응답에서 제외됩니다.",
            "제3자가 이미 저장하거나 복제한 내용까지 회수할 수는 없습니다.",
            "특징 태그는 누구나 볼 수 있는 반려동물 설명 정보이며, 공식 보호소 공고와 비교하는 데 사용합니다.",
            "특징 태그에는 이름, 전화번호, 상세한 사람 주소를 입력해서는 안 됩니다.",
            "특징 비교는 정해진 기준으로 후보를 돕는 기능일 뿐, 동일 개체를 확인하거나 AI 확률을 제시하지 않습니다.",
            "서비스가 발급한 사진 조회 주소는 발급 후 1시간이 지나면 만료됩니다. 그 전에는 주소를 확보한 사람이 사진에 접근할 수 있습니다. 외부 사이트의 사진 주소에는 이 기한이 적용되지 않습니다.",
          ]}
        />
      </Section>

      <Section id="retention" no={4} title="개인정보의 보유·이용 기간 및 파기">
        <LegalSubHeading>이용 중 보관과 개별 삭제</LegalSubHeading>
        <p>
          가입 중에는 로그인과 가입 관리를 위한 회원 식별 정보를 보관합니다. 게시물과 제보는
          삭제하거나 탈퇴할 때까지 서비스 제공에 사용합니다. 게시글이나 제보를 직접 삭제하면 이후 조회에서 제외되지만
          데이터베이스에 삭제 표시와 함께 원문이 남을 수 있습니다.
          이미 발급된 사진 조회 주소로는 만료 전까지 사진을 열 수 있는 경우가 있습니다.
        </p>
        <LegalSubHeading>회원 탈퇴 신청</LegalSubHeading>
        <p>
          로그인 후 마이페이지에 회원 탈퇴 버튼이 표시될 때는 처리 대상을 확인하고 동의해
          탈퇴할 수 있습니다. 버튼이 없거나 처리가 중단된 경우에도{" "}
          <Link href="#officer" className="underline underline-offset-2">제12조 문의처</Link>로
          ‘파인드마이펫 회원 탈퇴 요청’을 보낼 수 있습니다. 이메일 접수만으로 탈퇴가 완료되지는 않습니다.
        </p>
        <p>
          마이페이지의 미리보기는 조회 시점의 건수이며 이미 삭제한 게시물의 남은 기록도 포함합니다.
          파인드마이펫의 데이터 처리가 끝난 뒤 가입 연결을 해제합니다. 삭제된 데이터는 복구할 수 없습니다.
          가입 연결 해제만 실패했다면 같은 미리보기가 유효한 동안 해당 단계만 다시 시도할 수 있습니다.
          미리보기는 10분간 유효하며 만료되거나 로그인 세션이 바뀌면 다시 확인하고 동의해야 합니다.
        </p>
        <LegalSubHeading>탈퇴 시 처리하는 데이터와 남을 수 있는 기록</LegalSubHeading>
        <Bullets
          items={[
            "본인이 작성한 실종·입양 게시글은 작성자 정보와 연락처, 장소, 설명 등 원문을 지우고 다른 기록과의 연결에 필요한 최소한의 삭제 표시만 남깁니다. 전단지 부착 위치와 메모를 지우고 즐겨찾기·관심 지역 구독·알림에서 회원 연결을 제거합니다. 동물 특징 태그와 후기는 삭제합니다.",
            "본인이 남긴 목격 제보는 위치와 시각을 포함해 삭제되며 수색을 재개해도 다시 공개되지 않습니다. 제보의 정밀 좌표는 즉시 삭제합니다. 다른 사람의 글에 남긴 제보와 이미 삭제 표시된 제보도 회원 연결과 이름·메모·사진 주소까지 지웁니다.",
            "게시글에서 사진 연결을 끊습니다. 파인드마이펫에 올린 단독 소유 사진은 삭제를 예약하며, 외부 주소의 원본은 삭제되지 않습니다. 다른 회원의 글에서도 사용하는 사진은 마지막 참조가 사라지면 삭제 여부를 다시 확인합니다.",
            "사진 삭제는 즉시 예약하지만 처리 지연이나 실패로 원본이 남을 수 있습니다. 매일 실패 건을 점검하고 재시도 횟수를 소진하거나 삭제가 24시간 이상 지연되면 담당자가 원인과 원본 보관 여부를 확인합니다.",
            "다른 앱의 가입과 그 서비스에 필요한 회원 정보는 해당 서비스의 방침에 따라 유지됩니다. 공유 로그인 쿠키가 만료되면 다시 로그인해야 할 수 있습니다. 다른 서비스에 남은 가입이 없으면 공통 계정도 탈퇴 처리됩니다. 공통 계정은 비활성화하고 인증과 재가입 처리에 필요한 임시 정보 외의 개인정보를 지체 없이 삭제합니다. 임시 정보는 처리가 끝나면 파기합니다. 카카오 연결은 자동으로 해제되지 않습니다.",
            "탈퇴 처리 중이거나 응답을 받지 못한 경우를 포함해 약 10분간 재가입이나 글 작성 등이 제한될 수 있습니다.",
          ]}
        />
        <LegalSubHeading>백업과 복원</LegalSubHeading>
        <p>
          기존 백업에는 탈퇴 전 데이터가 남을 수 있습니다. 일일 백업은 생성 시점부터 최대 7일간 보관한 뒤 파기합니다.
          복제본·이전 버전·임시 사본도 원본 백업과 같은 기한에 파기합니다.
          서비스 외부에서 이미 저장한 게시물이나 검색엔진의 복사본은 직접 회수할 수 없습니다.
        </p>
        <p>
          백업을 복원할 때는 탈퇴·삭제 및 공개 범위 변경을 다시 적용한 뒤 서비스를 제공합니다.
          이를 위해 변경 대상의 최소 식별값과 변경 범위·시각만 별도로 관리하고,
          해당 변경 전 사본이 모두 만료되면 함께 파기합니다.
        </p>
        <LegalSubHeading>문의와 본인 확인 자료</LegalSubHeading>
        <p>
          본인 확인 자료는 확인 즉시 파기합니다. 문의 원문과 첨부파일은 처리와 결과 통지가 끝나면 삭제합니다.
          이의가 접수되면 해결에 필요한 정보만 접근을 제한해 별도로 보관하고 이의 처리가 끝나는 즉시 파기합니다.
          처리 단계와 완료일은 개인을 알아볼 수 없는 통계로만 남깁니다.
        </p>
        <p>다른 법령에 따라 보관해야 할 때는 해당 정보만 분리해 정해진 기간 동안 보관하고 기간이 끝나면 파기합니다.</p>
        <p>
          남은 기록의 삭제나 보관 기간은{" "}
          <Link href="#officer" className="underline underline-offset-2">제12조 문의처</Link>로
          문의할 수 있습니다. 연락처가 공개된 글은 탈퇴 전에도 직접 수정·삭제하거나 공개 범위를
          변경할 수 있습니다.
        </p>
      </Section>

      <Section id="third-party" no={5} title="개인정보의 제3자 제공 및 처리위탁">
        <p>
          서비스는 이용자의 개인정보를 판매하거나 마케팅 목적으로 제3자에게 이전하지 않습니다. 다만
          서비스 제공과 광고 게재를 위해 다음 사업자의 서비스를 이용하고 있으며, 이 과정에서 아래
          정보가 해당 사업자에게 전달되거나 해당 사업자가 이용자 브라우저에서 직접 정보를 수집합니다.
        </p>
        <Table
          head={["사업자", "이용 목적", "전달·수집되는 정보", "정책"]}
          rows={[
            [
              "Vercel Inc.",
              "웹사이트 호스팅 및 콘텐츠 전송",
              "모든 페이지 요청이 경유하므로 접속 IP, 브라우저 정보, 요청 경로 등 접속기록이 해당 사업자 로그에 기록됩니다.",
              <Ext key="v" href="https://vercel.com/legal/privacy-policy">
                보기
              </Ext>,
            ],
            ...(ADSENSE_ENABLED
              ? [
                  [
                    "Google LLC (AdSense)",
                    "광고 게재 및 광고 성과 측정",
                    "쿠키·광고 식별자, IP 주소, 조회한 페이지 정보 (브라우저에서 직접 수집)",
                    <Ext key="g" href="https://policies.google.com/technologies/partner-sites">
                      보기
                    </Ext>,
                  ],
                ]
              : []),
            ...(GA_ENABLED
              ? [
                  [
                    "Google LLC (Analytics)",
                    "서비스 이용 통계 분석",
                    "쿠키, IP 주소, 조회한 페이지 정보 (브라우저에서 직접 수집)",
                    <Ext key="ga" href="https://policies.google.com/privacy">
                      보기
                    </Ext>,
                  ],
                ]
              : []),
            [
              "주식회사 카카오 (AdFit)",
              "광고 게재",
              "쿠키·식별자, IP 주소, 조회한 페이지 정보 (브라우저에서 직접 수집)",
              <Ext key="kf" href="https://www.kakao.com/policy/privacy">
                보기
              </Ext>,
            ],
            [
              "주식회사 카카오 (로그인·지도·공유)",
              "소셜 로그인, 지도 표시, 게시글 공유",
              "로그인 시 카카오가 회원번호·닉네임·이메일을 서비스에 제공합니다. 지도 이용 시 브라우저의 IP·접속 정보가 카카오에 전달되며, 공유 버튼을 누르면 게시글 제목·설명·대표 이미지 주소·링크가 카카오에 전달됩니다.",
              <Ext key="k" href="https://www.kakao.com/policy/privacy">
                보기
              </Ext>,
            ],
            [
              "openrouteservice (HeiGIT gGmbH, 독일)",
              "실종 지점 기준 도보 도달범위 계산",
              "실종 지점의 좌표와 반경 값만 전송하며, 이용자를 식별할 수 있는 정보는 함께 보내지 않습니다.",
              <Ext key="o" href="https://openrouteservice.org/privacy-policy/">
                보기
              </Ext>,
            ],
          ]}
          minWidth={680}
        />
        <p>
          이 밖에 회원 인증 서버, API 게이트웨이, 사진 저장소는 파인드마이펫과 동일한 운영자가 직접
          운영하는 인프라이며 외부에 위탁하지 않습니다. 법령에 특별한 규정이 있거나 수사기관이
          적법한 절차에 따라 요구하는 경우에는 관련 법령에 따라 제공할 수 있습니다.
        </p>
      </Section>

      <Section id="overseas" no={6} title="개인정보의 국외 이전">
        <p>
          서비스는 다음과 같이 개인정보를 국외로 이전하고 있습니다. 이전 시기와 방법은 모두{" "}
          <b className="text-foreground">이용자가 서비스에 접속하거나 해당 기능을 이용하는 시점에
          네트워크를 통해 전송</b>하는 방식입니다.
        </p>
        <Table
          head={["이전받는 자", "이전 국가", "이전 항목", "이용 목적 및 보유 기간"]}
          rows={[
            [
              "Vercel Inc.",
              "미국",
              "접속 IP, 브라우저 정보, 요청 경로 등 접속기록",
              "웹사이트 호스팅. 보유 기간은 해당 사업자의 정책에 따릅니다.",
            ],
            ...(ADSENSE_ENABLED || GA_ENABLED
              ? [
                  [
                    "Google LLC",
                    "미국 및 Google이 서버를 운영하는 국가",
                    "쿠키·광고 식별자, IP 주소, 조회한 페이지 정보",
                    "광고 게재·측정 및 이용 통계 분석. 보유 기간은 해당 사업자의 정책에 따릅니다.",
                  ],
                ]
              : []),
            [
              "HeiGIT gGmbH (openrouteservice)",
              "독일",
              "실종 지점 좌표와 반경 값 (이용자 식별정보 미포함)",
              "도보 도달범위 계산. 응답 후 별도 보관하지 않습니다.",
            ],
          ]}
          minWidth={680}
        />
        <p>
          국외 이전을 원하지 않으시는 경우, 광고·분석 목적의 이전은 제7조의 방법으로 쿠키를
          차단하거나 개인 맞춤 광고를 해제하여 제한할 수 있습니다. 다만 호스팅을 통한 이전은 서비스
          접속 자체에 수반되므로 서비스 이용을 중단하는 것 외에 거부할 수 있는 방법이 없습니다.
        </p>
      </Section>

      <Section id="cookies" no={7} title="쿠키 등 자동수집장치의 운영과 광고">
        <LegalSubHeading>1. 서비스가 직접 사용하는 쿠키</LegalSubHeading>
        <Table
          head={["쿠키", "목적", "비고"]}
          rows={[
            [
              "accessToken",
              "로그인 상태 인증",
              "HttpOnly·Secure 속성이 적용되어 자바스크립트로 읽을 수 없습니다.",
            ],
            [
              "refreshToken",
              "인증 토큰의 자동 갱신",
              "만료되거나 갱신에 실패하면 다시 로그인해야 할 수 있습니다.",
            ],
          ]}
        />
        <p>
          두 쿠키는 로그인 유지에 필수적이며, 유효 기간은 서버 설정값에 따릅니다. 브라우저에서 이
          쿠키를 차단하면 로그인 기능을 이용할 수 없습니다.
        </p>

        <LegalSubHeading>2. 광고 및 분석 쿠키</LegalSubHeading>
        <Bullets
          items={[
            "제3자 공급업체(Google 포함)는 이용자의 이전 웹사이트 방문 기록을 바탕으로 광고를 게재하기 위해 쿠키를 사용합니다.",
            "Google이 광고 쿠키를 사용함으로써 Google과 그 파트너는 이 사이트 및/또는 인터넷상의 다른 사이트 방문 기록을 바탕으로 이용자에게 광고를 게재할 수 있습니다.",
            <span key="b3">
              이용자는 Google{" "}
              <Ext href="https://www.google.com/settings/ads">광고 설정</Ext>에서 개인 맞춤 광고를
              선택 해제할 수 있습니다. Google 외 제3자 공급업체의 쿠키 사용을 해제하려면{" "}
              <Ext href="https://www.aboutads.info/choices/">www.aboutads.info</Ext>를 방문하십시오.
            </span>,
            <span key="b4">
              서비스가 이용하는 광고 네트워크는{" "}
              {ADSENSE_ENABLED && (
                <>
                  <b className="text-foreground">Google AdSense</b>(
                  <Ext href="https://policies.google.com/technologies/ads">정책</Ext>)와{" "}
                </>
              )}
              <b className="text-foreground">카카오 AdFit</b>(
              <Ext href="https://www.kakao.com/policy/privacy">정책</Ext>)입니다. 각 사업자의 쿠키
              사용에 대한 자세한 내용은 해당 사이트에서 확인하실 수 있습니다.
            </span>,
            // Google 광고 설정과 aboutads.info 는 카카오를 커버하지 않는다. 지금 실제로 로드되는
            // 유일한 광고 스크립트가 AdFit 이므로, 거부 경로가 빠지면 법 §30①7 의 "거부에 관한
            // 사항"이 정작 유일한 트래커에 대해서만 비어 있게 된다.
            <span key="b-adfit">
              카카오 AdFit 의 맞춤형 광고는 카카오계정 설정의 광고 설정에서 맞춤형 광고 수신 동의를
              해제하여 거부할 수 있습니다. 자세한 내용은 카카오{" "}
              <Ext href="https://www.kakao.com/policy/privacy">개인정보 처리방침</Ext>을 참고하십시오.
            </span>,
            ...(GA_ENABLED
              ? [
                  <span key="b5">
                    서비스 이용 통계를 위해 Google Analytics를 사용합니다.{" "}
                    <Ext href="https://tools.google.com/dlpage/gaoptout">
                      Google Analytics 차단 브라우저 부가기능
                    </Ext>
                    을 설치하면 수집을 거부할 수 있습니다.
                  </span>,
                ]
              : []),
          ]}
        />

        <LegalSubHeading>3. 쿠키 거부 방법</LegalSubHeading>
        <p>
          이용자는 웹브라우저의 설정에서 쿠키 저장을 거부하거나 저장된 쿠키를 삭제할 수 있습니다.
        </p>
        <Bullets
          items={[
            "Chrome: 설정 → 개인정보 보호 및 보안 → 서드 파티 쿠키",
            "Safari: 환경설정 → 개인정보 보호 → 쿠키 및 웹사이트 데이터",
            "Edge: 설정 → 쿠키 및 사이트 권한 → 쿠키 및 사이트 데이터 관리",
          ]}
        />
      </Section>

      <Section id="rights" no={8} title="정보주체와 법정대리인의 권리와 행사 방법">
        <p>
          이용자는 언제든지 개인정보의 열람, 정정, 삭제, 처리정지를 요구할 수 있으며, 만 14세 미만
          아동의 경우 법정대리인이 이를 대리할 수 있습니다. 위임에 의한 대리 행사도 가능하며, 이
          경우 개인정보 보호법 시행규칙에 따른 위임장을 제출해야 합니다.
        </p>
        <LegalSubHeading>서비스 내에서 직접 할 수 있는 것</LegalSubHeading>
        <Bullets
          items={[
            "본인 게시글의 수정·삭제, 본인이 남긴 목격 제보와 전단지 위치의 삭제",
            "즐겨찾기와 관심 지역 구독의 해제",
            "로그아웃 및 표시용 프로필 정보 삭제",
            "마이페이지에 회원 탈퇴 버튼이 표시될 때 처리 대상 확인과 탈퇴 신청",
          ]}
        />
        <LegalSubHeading>
          문의처에서 요청하거나 확인할 수 있는 것
        </LegalSubHeading>
        <Bullets
          items={[
            "파인드마이펫 회원 탈퇴 요청 및 처리 결과 확인",
            "카카오로부터 제공받아 저장된 회원정보(닉네임·이메일)의 열람 및 정정",
            "삭제 표시된 게시물·제보와 탈퇴 후 남은 회원 정보의 삭제 요청 및 처리 범위 확인",
            "개인정보 처리의 정지 요구",
          ]}
        />
        <p>
          요청은 제12조의 이메일로 접수합니다. 본인과 요청 범위를 확인한 뒤 처리 결과를 회신합니다.
          다른 사람의 생명·신체를 해할 우려가 있거나 재산과 그 밖의 이익을 부당하게 침해할 우려가
          있는 경우 등 법령에서 정한 사유가 있으면 요청이 제한될 수 있으며, 이 경우 그 사유와 불복
          방법을 함께 안내합니다.
        </p>
      </Section>

      <Section id="children" no={9} title="만 14세 미만 아동의 개인정보">
        <p>
          서비스는 만 14세 미만 아동의 회원 가입을 권장하지 않습니다. 다만 카카오 로그인 과정에서
          연령 정보를 제공받지 않기 때문에{" "}
          <b className="text-foreground">시스템적으로 연령을 확인하는 절차는 두고 있지 않습니다.</b>{" "}
          만 14세 미만 아동이 법정대리인의 동의 없이 개인정보를 제공한 사실을 확인하게 되면 해당
          정보를 지체 없이 파기하며, 법정대리인은 제12조의 문의처로 확인·삭제를 요청할 수 있습니다.
        </p>
      </Section>

      <Section id="safety" no={10} title="안전성 확보 조치">
        <p>서비스는 개인정보 보호를 위해 다음과 같은 조치를 시행하고 있습니다.</p>
        <Bullets
          items={[
            "인증 토큰은 자바스크립트가 접근할 수 없는 HttpOnly·Secure 쿠키로만 전달하며, 브라우저 저장소에 토큰을 보관하지 않습니다.",
            "모든 통신 구간에 HTTPS를 적용합니다.",
            "회원이 게시글·목격 제보·전단지 위치를 삭제할 때는 서버에서 작성자 본인 여부를 확인합니다.",
            "서비스에서 관리하는 게시글 사진은 유효 기간 1시간의 서명된 조회 주소로 제공합니다. 외부 사진 주소는 해당 사이트의 공개 설정과 유효 기간을 따릅니다.",
            "관리자 권한은 서비스 운영자에게만 부여합니다.",
          ]}
        />
        <p className="text-xs">
          서비스는 개인정보 처리 이력에 대한 별도의 감사 로그 시스템, 저장 데이터의 암호화, 물리적
          접근 통제 설비를 아직 갖추고 있지 않습니다. 실제로 시행하지 않는 조치를 기재하지 않기 위해
          이 사실을 함께 밝힙니다.
        </p>
      </Section>

      <Section id="automated" no={11} title="자동화된 결정">
        <p>
          서비스는 이용자의 개인정보를 이용하여 이용자에게 법적 효력이나 그에 준하는 영향을 미치는
          완전히 자동화된 결정을 하지 않습니다. 개인 맞춤 광고는 제5조의 광고 사업자가 자체적으로
          수행하며, 해당 광고의 해제 방법은 제7조에 안내되어 있습니다.
        </p>
      </Section>

      <Section id="officer" no={12} title="개인정보 보호책임자 및 문의처">
        <p>
          개인정보 보호책임자와 연락처는{" "}
          <Link href="/privacy#officer" className="underline underline-offset-2">
            현행 방침 제12조의 담당자 및 이메일
          </Link>
          과 동일합니다.
        </p>
        <Table
          head={["구분", "내용"]}
          rows={[
            [
              "접수 범위",
              "개인정보 열람·정정·삭제·처리정지 요구, 게시물 삭제 요청, 탈퇴 후 남은 기록의 삭제 요청, 개인정보 관련 문의 및 신고, 파인드마이펫 회원 탈퇴 요청",
            ],
          ]}
          minWidth={420}
        />
        <LegalSubHeading>회원 탈퇴 문의 방법</LegalSubHeading>
        <ol className="list-decimal space-y-2 pl-5">
          <li>위 문의처의 이메일로 제목을 ‘파인드마이펫 회원 탈퇴 요청’으로 보내 주세요.</li>
          <li>
            본문에는 회원 탈퇴, 특정 게시물 삭제, 처리 결과 확인 중 원하는 항목을 적어 주세요.
            처리가 중단됐다면 대략적인 시각과 화면에서 마지막으로 확인한 단계만 적어 주세요.
          </li>
          <li>
            이메일 발신 주소만으로는 탈퇴 처리하지 않습니다. 본인 확인은 기존 로그인 또는 가입 시 확인된 연락 수단을 이용합니다.
            계정 접근이 어려우면 담당자가 필요한 최소한의 확인 방법을 안내합니다.
          </li>
          <li>
            본인과 요청 범위를 확인하고 처리 내용에 동의를 받은 뒤 진행합니다.
            확인된 연락 수단으로 데이터 삭제와 가입 연결 해제 결과, 사진의 삭제 예약과 완료 여부를 구분해 알려 드립니다.
            처리가 남으면 사유와 다음 확인 시점을 안내합니다. 이의 제기나 추가 삭제 요청은 같은 문의처로 보내 주세요.
          </li>
        </ol>
        <p className="font-semibold">
          비밀번호, 인증 코드, 로그인 쿠키, 신분증 사본이나 개인정보가 담긴 화면 캡처는 보내지 마세요.
        </p>
      </Section>

      <Section id="remedy" no={13} title="권익침해 구제 방법">
        <p>
          개인정보 침해로 인한 상담·피해 구제가 필요하신 경우 아래 기관에 문의하실 수 있습니다.
        </p>
        <Table
          head={["기관", "전화", "웹사이트"]}
          rows={[
            [
              "개인정보 분쟁조정위원회",
              "1833-6972",
              <Ext key="a" href="https://www.kopico.go.kr">
                kopico.go.kr
              </Ext>,
            ],
            [
              "개인정보침해 신고센터",
              "118",
              <Ext key="b" href="https://privacy.kisa.or.kr">
                privacy.kisa.or.kr
              </Ext>,
            ],
            [
              "대검찰청 사이버수사과",
              "1301",
              <Ext key="c" href="https://www.spo.go.kr">
                spo.go.kr
              </Ext>,
            ],
            [
              "경찰청 사이버범죄 신고시스템",
              "182",
              <Ext key="d" href="https://ecrm.police.go.kr">
                ecrm.police.go.kr
              </Ext>,
            ],
          ]}
          minWidth={460}
        />
      </Section>

      <Section id="changes" no={14} title="처리방침의 변경">
        <p>
          법령이나 서비스 내용의 변경에 따라
          방침을 개정하는 경우 시행 7일 전부터 서비스 내 공지를 통해 알리며, 이용자의 권리에 중대한
          영향을 미치는 변경은 시행 30일 전에 알립니다.
        </p>
        <div className="rounded-lg border p-4">
          <p className="font-semibold text-foreground">변경 이력</p>
          <ul className="mt-2 space-y-1">
            <li>
              {effectiveDate} 시행 예정 — 제1조·제2조·제4조·제8조·제12조의 탈퇴와 문의 절차,
              목격 제보와 사진 삭제, 공통 계정 처리 및 백업 보관·복원 기준
            </li>
            <li>
              같은 개정안의 제3조에 공개 전단지 위치·외부 지도 SDK, 삭제 여부와 전단지·부모 게시글
              상태에 따른 공개 응답 조건 및 외부 복제 한계, 공개 특징 태그·공식 보호소 공고 비교와 비식별 입력 주의사항,
              결정적 후보 보조의 한계를 실제 처리에 맞게 고지
            </li>
            <li>
              같은 개정안의 제2조·제3조에 게시글 작성자명·연락처 공개 설정, 완료 상태의 연락처
              공개 제한, 외부 복제·캐시 주의사항을 실제 처리에 맞게 개정
            </li>
            <li>
              2026년 7월 26일 — 마이페이지 회원 탈퇴 기능 도입에 따라 제4조(회원 탈퇴 시의 처리
              신설), 제8조(탈퇴를 서비스 내 직접 처리 항목으로 이동), 제12조(접수 범위) 개정
            </li>
            <li>{ENACTED_DATE} — 최초 제정</li>
          </ul>
        </div>
      </Section>

      <div className="mt-10 rounded-md border p-4 text-sm">
        <p className="font-bold">함께 보기</p>
        <p className="mt-1 text-muted-foreground">
          서비스 이용 조건과 게시물·공공데이터에 관한 안내는{" "}
          <Link href="/notice/fmp-policy/terms" className="underline underline-offset-2">
            이용약관
          </Link>
          을, 실종·유기동물 제도에 대한 문의는{" "}
          <Link href="/faq" className="underline underline-offset-2">
            자주 묻는 질문
          </Link>
          을 참고하세요.
        </p>
      </div>
    </main>
  );
}
