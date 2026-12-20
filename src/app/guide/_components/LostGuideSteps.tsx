import Link from "next/link";
import { LOST_GUIDE_STEPS } from "@/content/lostGuide";

export function LostGuideSteps({ mode }: { mode: "summary" | "detail" }) {
  return (
    <ol className="space-y-4">
      {LOST_GUIDE_STEPS.map((step, index) => (
        <li
          id={step.id}
          key={step.id}
          className="relative scroll-mt-24 rounded-2xl border border-border bg-surface-raised p-5 sm:p-6"
        >
          {step.legacyAnchor ? (
            <span
              id={step.legacyAnchor}
              className="absolute -top-24"
              aria-hidden="true"
            />
          ) : null}
          <p className="text-sm font-semibold text-wine">{index + 1}</p>
          <h3 className="mt-1 text-lg font-semibold text-ink">{step.title}</h3>
          <p className="mt-2 text-base leading-7 text-content-secondary">
            {mode === "detail" ? step.detail : step.summary}
          </p>
          {step.actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:ring-offset-2"
            >
              {action.label}
            </Link>
          ))}
        </li>
      ))}
    </ol>
  );
}
