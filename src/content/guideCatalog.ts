import type { GuideSlug } from "./contentTypes";

export type GuideCardId =
  | "lost-first-steps"
  | "found-animal"
  | "shelter-return"
  | "shelter-adoption"
  | "dog-walk-safety"
  | "cat-escape-prevention";

export interface GuideCard {
  id: GuideCardId;
  title: string;
  description: string;
  href: `/guide/${GuideSlug}` | "/faq#shelter-return";
  linkLabel: string;
}

export const GUIDE_CATALOG: readonly GuideCard[] = [
  { id: "lost-first-steps", title: "반려동물을 잃어버렸을 때", description: "관할 기관에 유실 사실을 알리고 보호 공고와 공개 소식을 확인하는 순서를 봅니다.", href: "/guide/lost-dog", linkLabel: "첫 행동 순서 보기" },
  { id: "found-animal", title: "길에서 헤매는 동물을 발견했을 때", description: "사람과 동물의 안전을 먼저 살피고 관할 지자체나 보호센터에 알리는 방법을 봅니다.", href: "/guide/found-animal", linkLabel: "신고·인계 순서 보기" },
  { id: "shelter-return", title: "보호소에서 내 아이를 찾았을 때", description: "보호자 확인 자료와 반환 비용처럼 방문 전에 확인할 내용을 정리했습니다.", href: "/faq#shelter-return", linkLabel: "반환 절차 보기" },
  { id: "shelter-adoption", title: "보호소 입양을 준비할 때", description: "입양 가능 여부 확인부터 상담·교육·돌봄 계획까지 일반적인 순서를 살펴봅니다.", href: "/guide/shelter-adoption", linkLabel: "입양 준비 순서 보기" },
  { id: "dog-walk-safety", title: "산책 중 이탈을 예방할 때", description: "산책 전 장비, 주변 자극, 보호자 연락처를 차분히 점검합니다.", href: "/guide/dog-walk-safety", linkLabel: "산책 안전 점검 보기" },
  { id: "cat-escape-prevention", title: "고양이의 탈출을 예방할 때", description: "문·창문과 이동장, 생활 환경을 점검하고 유실 시 기관에 전달할 정보를 정리합니다.", href: "/guide/cat-escape-prevention", linkLabel: "생활 환경 점검 보기" },
];

export const HOME_GUIDE_IDS: readonly GuideCardId[] = [
  "lost-first-steps",
  "shelter-return",
  "shelter-adoption",
  "dog-walk-safety",
];

export const HOME_GUIDES = HOME_GUIDE_IDS.map((id) => {
  const guide = GUIDE_CATALOG.find((item) => item.id === id);
  if (!guide) throw new Error(`missing home guide: ${id}`);
  return guide;
});
