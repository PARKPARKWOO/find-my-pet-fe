import { unstable_noStore as noStore } from "next/cache";
import Link from "next/link";
import RegionRetryButton from "./RegionRetryButton";

export default function RegionUnavailable() {
  // Do not persist a transient lookup error as the regional landing page.
  noStore();
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 pb-24">
      <h1 className="text-2xl font-bold">지역별 보호 공고를 불러오지 못했어요</h1>
      <p className="my-4 text-content-secondary" role="status">
        잠시 후 다시 시도하거나 국가동물보호정보시스템에서 직접 확인해 주세요.
      </p>
      <RegionRetryButton />
      <div className="mt-4 flex flex-wrap gap-4">
        <a href="https://www.animal.go.kr/front/index.do" className="underline">
          국가동물보호정보시스템
        </a>
        <Link href="/faq#shelter-check" className="underline">보호소에 확인하는 방법</Link>
      </div>
    </main>
  );
}
