import Link from "next/link";

export default function MissingNotice() {
  return (
    <main className="mx-auto max-w-2xl py-20 text-center">
      <h1 className="mb-2 text-xl font-bold">보호 공고를 찾을 수 없어요</h1>
      <p className="mb-6 text-sm text-content-muted">주소를 확인하거나 보호 공고 목록에서 다시 찾아보세요.</p>
      <Link href="/abandonment" className="underline">보호 공고 목록</Link>
    </main>
  );
}
