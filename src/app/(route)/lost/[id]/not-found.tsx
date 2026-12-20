import Link from "next/link";

export default function MissingPost() {
  return (
    <main className="mx-auto max-w-2xl py-20 text-center">
      <h1 className="mb-4 text-xl font-bold">실종 소식을 찾을 수 없어요</h1>
      <Link href="/lost" className="underline">실종 소식 목록에서 다시 찾기</Link>
    </main>
  );
}
