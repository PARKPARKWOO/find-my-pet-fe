import type { SourceLink } from "./contentTypes";

export interface GuideAction { label: string; href: "/register" | "/abandonment/region" | "/flyer" }
export interface LostGuideStep {
  id: "search-nearby" | "official-report" | "check-notices" | "share-news" | "make-flyer" | "close-search";
  legacyAnchor?: "수색" | "전단지";
  title: string;
  summary: string;
  detail: string;
  actions: readonly GuideAction[];
  sourceLinks: readonly SourceLink[];
}

const MAFRA = { label: "농림축산식품부 반려동물 유실 시 대응요령", url: "https://mafra.go.kr/bbs/home/796/571806/artclView.do" } as const;
const PUBLIC = { label: "국가동물보호정보시스템 보호동물 현황", url: "https://www.animal.go.kr/front/index.do" } as const;
const CENTERS = { label: "국가동물보호정보시스템 동물보호센터 안내", url: "https://www.animal.go.kr/front/awtis/institution/institutionList.do?menuNo=1000000059" } as const;
const DEPARTMENTS = { label: "국가동물보호정보시스템 지자체 담당부서 안내", url: "https://www.animal.go.kr/front/awtis/relevant/relevantList.do?menuNo=5000000014" } as const;

export const GUIDE_PRIMARY_ACTIONS: readonly GuideAction[] = [
  { label: "보호 공고 확인", href: "/abandonment/region" },
  { label: "실종 소식 등록", href: "/register" },
  { label: "가입 없이 실종 전단지 만들기", href: "/flyer" },
];

export const LOST_GUIDE_STEPS: readonly LostGuideStep[] = [
  { id: "official-report", title: "관할 기관에 유실 사실 알리기", summary: "관할 지자체와 동물보호센터에 실종 시각·장소·특징을 전달합니다.", detail: "실종 장소, 시간, 종·품종, 색과 특징, 동물등록번호, 연락 가능한 번호를 준비하세요. 지역 담당부서와 인근 보호센터 양쪽에 정보를 전달하고 인계 여부를 확인하세요.", actions: [], sourceLinks: [MAFRA, CENTERS, DEPARTMENTS] },
  { id: "search-nearby", legacyAnchor: "수색", title: "마지막으로 본 장소 주변 수색하기", summary: "마지막으로 본 장소와 시각을 기록하고 주변의 조용한 곳과 숨을 만한 틈을 살펴보세요. 새 목격 제보가 오면 수색 범위를 조정하세요.", detail: "새 목격 정보가 들어오면 장소와 시각을 기록하고 기관 신고 내용과 공개 소식을 함께 갱신하세요. 지도에 표시된 탐색 범위는 추정치입니다. 실제 목격 정보와 주변 지형을 살펴 어디부터 찾아볼지 정하세요.", actions: [], sourceLinks: [MAFRA] },
  { id: "check-notices", title: "주변 지역 보호 공고 살피기", summary: "실종 지역과 인접 시군구의 새 보호 공고를 사진과 특징으로 비교합니다.", detail: "공고 종료 표시는 반환이나 입양 같은 최종 상태를 뜻하지 않습니다. 닮은 동물을 찾으면 해당 보호소에 현재 상태와 확인 방법을 직접 문의하세요.", actions: [GUIDE_PRIMARY_ACTIONS[0]], sourceLinks: [PUBLIC] },
  { id: "share-news", title: "이웃에게 공개 소식 공유하기", summary: "최근 사진, 마지막 위치·시간, 눈에 띄는 특징과 안전한 연락 방법을 적습니다.", detail: "파인드마이펫에 올린 실종 소식은 이웃에게 공개됩니다. 소식 등록은 공식 유실 신고를 대신하지 않습니다. 상세 주소나 불필요한 개인정보는 공개하지 마세요.", actions: [GUIDE_PRIMARY_ACTIONS[1]], sourceLinks: [] },
  { id: "make-flyer", legacyAnchor: "전단지", title: "사진과 특징을 담은 실종 전단지 만들기", summary: "식별하기 쉬운 사진, 실종 장소·시간, 특징, 연락 방법을 크게 보이게 적습니다.", detail: "부착 전 시설이나 관리자의 허가를 확인하고, 공개 연락처 범위를 정하세요. 인쇄할 때 선택한 용지와 배율을 다시 확인하세요.", actions: [GUIDE_PRIMARY_ACTIONS[2]], sourceLinks: [] },
  { id: "close-search", title: "다시 만난 뒤 소식 종료", summary: "진행 중 표시를 끝내고 도움을 준 사람에게 상황을 알립니다.", detail: "파인드마이펫에 올린 글의 상태를 변경하고 이웃에게 소식을 전하세요. 동물등록 연락처와 산책 장비, 출입문도 점검하세요.", actions: [], sourceLinks: [] },
];
