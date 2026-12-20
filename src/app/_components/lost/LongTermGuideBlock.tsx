"use client";

import Link from "next/link";
import { getTimeStage, elapsedHoursSince } from "@/lib/searchRadius";

interface Props {
  missingTime: string;
  place?: string;
}

// 실종 72시간 이후에 표시하는 추가 확인 사항.
export default function LongTermGuideBlock({ missingTime, place }: Props) {
  const stage = getTimeStage(missingTime);
  if (stage === "GOLDEN" || stage === "EXTENDED") return null;

  const isSevere = stage === "FADING" || stage === "EXPIRED";
  const hours = elapsedHoursSince(missingTime);
  const days = Math.floor(hours / 24);

  return (
    <section
      className={`mt-4 p-4 rounded-lg border ${
        isSevere ? "bg-destructive/10 border-destructive/40" : "bg-waiting/10 border-waiting/40"
      }`}
    >
      <h3 className="font-bold text-base mb-2">
        {isSevere
          ? `${days}일 경과 — 최근 목격 장소를 다시 확인하세요`
          : `${days}일 경과 — 수색 기록을 점검하세요`}
      </h3>
      <p className="text-sm mb-3 text-content-secondary">
        {isSevere
          ? "목격 제보를 모으면서 다음 항목도 확인해 주세요."
          : "주변 수색과 함께 확인해 주세요."}
      </p>

      <ul className="space-y-2 text-sm">
        <li>
          <b>유기동물 공공DB 매일 체크</b>
          {" — "}
          <Link href="/abandonment" className="text-forest-strong underline">
            지금 보호소 공고 보기
          </Link>
        </li>
        <li>
          <b>근처 동물보호소 / 동물병원 임시보호 확인</b>
          {place ? ` (${place} 주변)` : ""}
        </li>
        <li>
          <b>SNS · 지역 커뮤니티 재게시</b> — 당근 동네생활, 지역 맘카페
        </li>
        <li>
          <b>전단지 장기 비치 체크</b> — 24시간 편의점, 동물병원 대기실
        </li>
      </ul>

      {isSevere && (
        <p className="mt-3 text-xs text-action-destructive">
          * 2주 이상 경과 시 사진 기반 자동 매칭(AI)이 더 효과적입니다. 아래 섹션의 닮은 아이들을 꼭 확인하세요.
        </p>
      )}
    </section>
  );
}
