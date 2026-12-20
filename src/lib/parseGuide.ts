import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { GUIDE_SLUGS, type GuideArticle } from "@/content/contentTypes";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}, "invalid calendar date");

const sourceLink = z.object({
  label: z.string().trim().min(1),
  url: z.string().url().startsWith("https://"),
});

export const guideMatterSchema = z
  .object({
    title: z.string().trim().min(1),
    subtitle: z.string().trim().min(1),
    description: z.string().trim().min(1),
    publishedAt: date,
    updatedAt: date,
    reviewedAt: date,
    sourceLinks: z.array(sourceLink).min(1),
    slug: z.enum(GUIDE_SLUGS),
    thumbnail: z.string().trim().min(1).optional(),
    thumbnailAlt: z.string().trim().min(1).optional(),
  })
  .superRefine((value, context) => {
    if (value.publishedAt > value.updatedAt || value.updatedAt > value.reviewedAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "publication, update and review dates must be in order",
      });
    }
    if (Boolean(value.thumbnail) !== Boolean(value.thumbnailAlt)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "thumbnail and thumbnailAlt must be provided together",
      });
    }
  });

const GUIDES_PATH = path.join(process.cwd(), "src", "guides");

export function parseGuideSource(source: string, sourcePath: string): GuideArticle {
  const { content, data } = matter(source);
  const metadata = guideMatterSchema.parse(data);
  const fileSlug = path.basename(sourcePath, path.extname(sourcePath));
  if (metadata.slug !== fileSlug) {
    throw new Error(`guide slug ${metadata.slug} does not match filename ${fileSlug}`);
  }
  return { ...metadata, content, sourcePath };
}

export function getAllGuides(): GuideArticle[] {
  // Only read the local, reviewed MDX files. Never interpolate a URL parameter.
  const guides = GUIDE_SLUGS.map((slug) => {
    const sourcePath = path.join(GUIDES_PATH, `${slug}.mdx`);
    return parseGuideSource(fs.readFileSync(sourcePath, "utf8"), sourcePath);
  });
  return guides.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return getAllGuides().find((guide) => guide.slug === slug);
}
