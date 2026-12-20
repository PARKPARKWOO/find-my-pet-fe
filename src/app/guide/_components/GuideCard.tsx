import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { GuideCard as GuideCardData } from "@/content/guideCatalog";

export function GuideCard({ guide }: { guide: GuideCardData }) {
  return (
    <li className="flex h-full flex-col rounded-3xl border border-border bg-surface-paper p-6 shadow-raised">
      <h3 className="font-editorial text-xl font-semibold text-ink">{guide.title}</h3>
      <p className="mt-3 text-base leading-7 text-content-secondary">{guide.description}</p>
      <Link
        href={guide.href}
        className="mt-auto inline-flex min-h-11 items-center gap-2 pt-5 font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
      >
        {guide.linkLabel}
        <ArrowUpRight aria-hidden className="size-4" />
      </Link>
    </li>
  );
}
