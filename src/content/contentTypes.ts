export const GUIDE_SLUGS = [
  "lost-dog",
  "dog-walk-safety",
  "cat-escape-prevention",
  "found-animal",
  "shelter-adoption",
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export interface SourceLink {
  label: string;
  url: string;
}

export interface GuideMetadata {
  title: string;
  subtitle: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  reviewedAt: string;
  sourceLinks: readonly SourceLink[];
  slug: GuideSlug;
  thumbnail?: string;
  thumbnailAlt?: string;
}

export interface GuideArticle extends GuideMetadata {
  content: string;
  sourcePath: string;
}
