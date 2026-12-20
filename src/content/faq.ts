import type { SourceLink } from "./contentTypes";

export type FaqId = "shelter-check" | "missing-report" | "found-animal-report" | "search-radius" | "shelter-return" | "notice-period" | "after-notice" | "adoption-process" | "animal-registration" | "data-source";
export type FaqGroupId = "lost-or-found" | "shelter-return" | "adoption-and-registration" | "product-data";
interface ActionLink { href: string; label: string }
export interface FaqEntry { id: FaqId; groupId: FaqGroupId; q: string; a: string; reviewedAt: string; actionLinks: readonly ActionLink[]; sourceLinks: readonly SourceLink[] }

const MAFRA = { label: "농림축산식품부 반려동물 유실 시 대응요령", url: "https://mafra.go.kr/bbs/home/796/571806/artclView.do" } as const;
const PUBLIC = { label: "국가동물보호정보시스템 보호동물 현황", url: "https://www.animal.go.kr/front/index.do" } as const;
const CENTERS = { label: "국가동물보호정보시스템 동물보호센터 안내", url: "https://www.animal.go.kr/front/awtis/institution/institutionList.do?menuNo=1000000059" } as const;
const DEPARTMENTS = { label: "국가동물보호정보시스템 지자체 담당부서 안내", url: "https://www.animal.go.kr/front/awtis/relevant/relevantList.do?menuNo=5000000014" } as const;
const FOUND_GUIDE = { label: "국가동물보호정보시스템 구조가 필요한 동물 발견시 대처 요령", url: "https://www.animal.go.kr/front/community/show.do?boardId=contents&menuNo=1000000056&seq=209" } as const;
const PROTECTION_LAW = { label: "국가법령정보센터 동물보호법 제39조부터 제46조", url: "https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028318771" } as const;
const REGISTRATION_LAW = { label: "국가법령정보센터 동물보호법 제15조", url: "https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1028318041" } as const;
const REGISTRATION_SCOPE = { label: "국가법령정보센터 동물보호법 시행령 제4조", url: "https://law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1030926987" } as const;
const REGISTRATION_CHANGES = { label: "국가법령정보센터 동물보호법 시행령 제10조부터 제12조", url: "https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lspttninfSeq=180231" } as const;

export const FAQ_ENTRIES: readonly FaqEntry[] = [
  { id: "shelter-check", groupId: "lost-or-found", q: "잃어버린 반려동물이 보호소에 있는지 어떻게 확인하나요?", a: "국가동물보호정보시스템과 파인드마이펫 지역별 보호 공고에서 실종 지역과 인접 시군구를 함께 확인하세요. 닮은 동물을 찾으면 공고 상태만으로 판단하지 말고 보호소에 직접 연락해 현재 상태와 확인 방법을 물어보세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/abandonment/region", label: "지역별 보호 공고 확인" }, { href: "/guide/lost-dog", label: "실종 첫날 순서 보기" }], sourceLinks: [PUBLIC, CENTERS] },
  { id: "missing-report", groupId: "lost-or-found", q: "실종 사실은 어디에 알려야 하나요?", a: "관할 지자체 동물보호 담당부서와 인근 동물보호센터에 유실 사실을 알리세요. 파인드마이펫에 실종 소식을 등록하면 이웃에게 알릴 수 있습니다. 소식 등록은 공식 유실 신고를 대신하지 않습니다.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/register", label: "실종 소식 등록" }], sourceLinks: [MAFRA, CENTERS, DEPARTMENTS] },
  { id: "found-animal-report", groupId: "lost-or-found", q: "길에서 헤매는 동물을 발견하면 어떻게 해야 하나요?", a: "먼저 사람과 동물의 안전을 확인하고, 무리하게 붙잡지 말고 관할 지자체나 동물보호센터에 연락하세요. 목줄이나 인식표는 안전하게 확인할 수 있을 때만 살펴보고, 판매하거나 임의로 소유하지 마세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/guide/found-animal", label: "발견 동물 신고·인계 순서 보기" }, { href: "/lost", label: "공개 실종 소식 확인" }], sourceLinks: [FOUND_GUIDE, CENTERS, DEPARTMENTS] },
  { id: "search-radius", groupId: "lost-or-found", q: "탐색 범위 지도에서 반려동물의 실제 위치를 알 수 있나요?", a: "아니요. 지도에는 실종 장소와 동물의 종류, 경과 시간 등을 바탕으로 추정한 범위가 표시됩니다. 도로망 정보를 활용할 수 있는 경우에는 도로를 따라 갈 수 있는 범위를, 그 외에는 원형으로 추정한 범위를 보여 줍니다. 실제 목격 정보와 주변 지형을 확인해 어디부터 찾아볼지 정하세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/guide#수색", label: "수색 안내 보기" }], sourceLinks: [] },
  { id: "shelter-return", groupId: "shelter-return", q: "보호소에서 내 반려동물을 찾았어요. 바로 데려올 수 있나요?", a: "소유자임을 확인한 뒤 반환받을 수 있습니다. 신분증과 동물등록 정보, 함께 찍은 사진, 특징 설명을 준비해 보호소에 먼저 연락하세요. 보호 비용은 지역 조례와 실제 보호 상황에 따라 청구될 수 있습니다.", reviewedAt: "2026-12-20", actionLinks: [], sourceLinks: [PROTECTION_LAW, CENTERS] },
  { id: "notice-period", groupId: "shelter-return", q: "보호 공고 기간은 얼마나 되나요?", a: "법정 보호 공고는 7일 이상입니다. 이 기간과 소유권 기준은 다르며, 공고한 날부터 10일이 지나도 소유자 등을 알 수 없을 때 지방자치단체가 소유권을 취득할 수 있습니다.", reviewedAt: "2026-12-20", actionLinks: [], sourceLinks: [PROTECTION_LAW] },
  { id: "after-notice", groupId: "shelter-return", q: "보호 공고가 끝나면 곧바로 입양할 수 있나요?", a: "아니요. 공고 종료는 반환·입양·보호 종료 같은 최종 상태를 뜻하지 않습니다. 입양을 생각하고 있다면 보호소에 현재 상태, 지자체의 소유권 취득 여부, 신청 가능 시점을 직접 확인하세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/guide/shelter-adoption", label: "보호소 입양 준비 보기" }], sourceLinks: [PROTECTION_LAW, CENTERS] },
  { id: "adoption-process", groupId: "adoption-and-registration", q: "보호소 입양은 어떤 순서로 진행되나요?", a: "먼저 보호소에 현재 상태와 입양 신청 가능 시점을 확인하세요. 신청서, 상담, 교육, 방문과 지원 제도는 보호소와 지자체마다 다를 수 있으므로 필요한 서류와 일정을 해당 기관에 물어봐야 합니다. 보호소 입양 신청은 해당 기관에 직접 하세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/guide/shelter-adoption", label: "입양 준비 순서 보기" }, { href: "/abandonment/region", label: "지역별 보호 공고 확인" }], sourceLinks: [CENTERS, DEPARTMENTS] },
  { id: "animal-registration", groupId: "adoption-and-registration", q: "동물등록은 의무인가요?", a: "주택이나 준주택에서 기르는 개와 그 밖의 장소에서 반려 목적으로 기르는 개는 생후 2개월부터 등록 대상입니다. 고양이는 자율 등록할 수 있습니다. 지역별 예외와 소유자·주소·연락처 변경 신고 절차는 관할 지자체에 확인하세요.", reviewedAt: "2026-12-20", actionLinks: [], sourceLinks: [MAFRA, REGISTRATION_LAW, REGISTRATION_SCOPE, REGISTRATION_CHANGES] },
  { id: "data-source", groupId: "product-data", q: "파인드마이펫의 보호 공고 데이터는 어디에서 오나요?", a: "국가동물보호정보시스템의 공공데이터를 이용하며 새 공고가 반영되기까지 시간이 걸릴 수 있습니다. 보호 공고 목록은 진행 중인 공고를 기본으로 보여 줍니다. ‘공고 종료’ 또는 ‘전체’ 필터를 선택하면 종료 공고도 볼 수 있습니다. 통합검색에서는 종료된 공고에 ‘공고 종료’ 표시가 붙습니다. 현재 보호·입양·반환 상태는 해당 보호소에 확인하세요.", reviewedAt: "2026-12-20", actionLinks: [{ href: "/abandonment/region", label: "지역별 보호 공고 확인" }], sourceLinks: [PUBLIC] },
];

export const FAQ_GROUPS = [
  { id: "lost-or-found", title: "잃어버렸거나 발견했어요", entryIds: ["shelter-check", "missing-report", "found-animal-report", "search-radius"] },
  { id: "shelter-return", title: "보호소에서 내 아이를 찾았어요", entryIds: ["shelter-return", "notice-period", "after-notice"] },
  { id: "adoption-and-registration", title: "입양·등록을 준비해요", entryIds: ["adoption-process", "animal-registration"] },
  { id: "product-data", title: "파인드마이펫 데이터가 궁금해요", entryIds: ["data-source"] },
] as const;

export const FAQ_BY_ID = Object.fromEntries(FAQ_ENTRIES.map((entry) => [entry.id, entry])) as Record<FaqId, FaqEntry>;
