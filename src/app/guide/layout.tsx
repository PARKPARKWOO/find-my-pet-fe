import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  { href: "/guide#lost-now", label: "잃어버렸을 때" },
  { href: "/faq", label: "상황별 질문" },
  { href: "/guide#guide-list", label: "안내 글 모아보기" },
] as const;

export default function GuideLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <nav
        aria-label="반려동물 안내"
        className="flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-paper hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
          >
            {link.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
