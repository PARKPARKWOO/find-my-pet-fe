const NOTICE_DAY = "2026-12-20";
const EFFECTIVE_DAY = "2027-01-20";

function formatDay(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export const effectiveDate = formatDay(EFFECTIVE_DAY);

export function RevisionDates({ enacted }: { enacted?: string }) {
  return (
    <dl className="my-5 space-y-2 rounded-xl border bg-muted/30 p-4 text-sm leading-6">
      {enacted && (
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted-foreground">최초 제정일</dt>
          <dd>{enacted}</dd>
        </div>
      )}
      <div className="flex gap-3">
        <dt className="w-20 shrink-0 text-muted-foreground">공지일</dt>
        <dd><time dateTime={NOTICE_DAY}>{formatDay(NOTICE_DAY)}</time></dd>
      </div>
      <div className="flex gap-3">
        <dt className="w-20 shrink-0 font-semibold">시행 예정일</dt>
        <dd className="font-semibold">
          <time dateTime={EFFECTIVE_DAY + "T00:00:00+09:00"}>{effectiveDate} 0시</time> (한국 시간)
        </dd>
      </div>
    </dl>
  );
}
