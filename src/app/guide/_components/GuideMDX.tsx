import type { ComponentPropsWithoutRef } from "react";
import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";

function GuideLink({
  href = "",
  children,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const external = /^https?:\/\//.test(href);

  if (!external) {
    return (
      <Link
        href={href}
        className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
      >
        {children}
      </Link>
    );
  }

  return (
    <a
      {...props}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
    >
      {children}
    </a>
  );
}

const components = {
  h2: (props: ComponentPropsWithoutRef<"h2">) => (
    <h2
      {...props}
      className="mt-12 font-editorial text-2xl font-semibold text-ink"
    />
  ),
  h3: (props: ComponentPropsWithoutRef<"h3">) => (
    <h3 {...props} className="mt-8 text-xl font-semibold text-ink" />
  ),
  p: (props: ComponentPropsWithoutRef<"p">) => (
    <p {...props} className="mt-4 text-base leading-7 text-content-secondary" />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul
      {...props}
      className="mt-4 list-disc space-y-2 pl-6 text-base leading-7"
    />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol
      {...props}
      className="mt-4 list-decimal space-y-2 pl-6 text-base leading-7"
    />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => <li {...props} />,
  blockquote: (props: ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote
      {...props}
      className="mt-6 border-l-4 border-clay bg-surface-paper p-4 text-base leading-7"
    />
  ),
  a: GuideLink,
};

export function GuideMDX({ source }: { source: string }) {
  return <MDXRemote source={source} components={components} />;
}
