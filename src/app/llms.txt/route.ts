import { FAQ_BY_ID } from "@/content/faq";
import { GUIDE_CATALOG } from "@/content/guideCatalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SITE = "https://findmypet.platformholder.site";

const BASE_LLMS = `# 파인드마이펫 (Find-My-Pet)

> 반려동물을 잃어버리거나 발견한 사람이 실종 소식과 전국 보호소 공고를 함께 확인하고 전단지를 만들 수 있는 한국어 서비스입니다.

## 주요 페이지

- [파인드마이펫](${SITE}/): 실종 소식과 전국 보호 공고를 한곳에서 확인
- [실종동물 찾는 법](${SITE}/guide): 실종 직후 할 일과 상황별 가이드
- [가입 없이 실종 전단지 만들기](${SITE}/flyer): 전단지 작성과 인쇄
- [자주 묻는 질문](${SITE}/faq): 보호 공고 기간과 소유권 취득 요건, 반환과 입양 절차
- [지역별 보호 공고](${SITE}/abandonment/region): 시도·시군구별 보호 공고
`;

const LIST_LLMS = `- [집을 잃었어요](${SITE}/lost): 실종 소식 목록
- [보호소에서 가족을 기다려요](${SITE}/abandonment): 전국 보호소의 보호 동물 목록
`;

const guideLinks = GUIDE_CATALOG.filter(({ href }) => href.startsWith("/guide/"))
  .map(({ title, description, href }) => `- [${title}](${SITE}${href}) ${description}`)
  .join("\n");

const answers = (["search-radius", "notice-period", "after-notice", "data-source"] as const)
  .map((id) => FAQ_BY_ID[id])
  .map(({ q, a }) => `### ${q}\n\n${a}`)
  .join("\n\n");

const GUIDANCE = `
## 상황별 가이드

${guideLinks}

## 자주 묻는 질문

${answers}

[전체 문답과 출처](${SITE}/faq) · [사이트맵](${SITE}/sitemap.xml)
`;

export function GET(): Response {
  return new Response(`${BASE_LLMS}${LIST_LLMS}${GUIDANCE}`, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
