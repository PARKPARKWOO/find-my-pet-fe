import { sharePhotoSrc } from "./lostPhoto";
import { z } from "zod";
import { BASE_URL } from "@/app/constant/api";

export const LOST_HEADER = "x-fmp-lost-result";
const MAX_HEADER_LENGTH = 3072;
const status = z.enum(["SEARCHING", "SEEN", "FOUND"]);
export const isLostId = (id: string) => /^[A-Za-z0-9_-]{1,100}$/.test(id);

function publicPhoto(value: string): string | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

// The legacy detail response has no id. Check it when provided by a newer API.
// Strip every field except those needed for the public article and its social card.
const wirePost = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1),
  description: z.string(),
  missingAnimalStatus: status,
  imageUrls: z.array(z.object({ image: z.string() })),
});
const publicResult = z.discriminatedUnion("state", [
  z.object({ state: z.literal("missing"), id: z.string() }),
  z.object({
    state: z.literal("ready"),
    id: z.string(),
    post: z.object({
      title: z.string().min(1),
      description: z.string(),
      missingAnimalStatus: status,
      image: z.string().transform(publicPhoto).nullable(),
    }),
  }),
]);
type PublicResult = z.infer<typeof publicResult>;
type LostResult = PublicResult | { state: "unavailable" };
export type LostSummary = Extract<PublicResult, { state: "ready" }>["post"];

function excerpt(text: string, limit: number) {
  const chars = Array.from(text.trim().replace(/\s+/g, " "));
  return chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : chars.join("");
}

type PublicPost = { state: "ready"; post: z.infer<typeof wirePost> } | Exclude<LostResult, { state: "ready" }>;

export async function fetchPublicPost(id: string, forPhoto = false): Promise<PublicPost> {
  if (!isLostId(id)) return { state: "missing", id };
  try {
    const response = await fetch(BASE_URL + "/post/" + encodeURIComponent(id), {
      credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if ((forPhoto && (response.status === 401 || response.status === 403)) || response.status === 404 ||
        (response.status === 400 && (await response.json())?.code === "NOT_FOUND_POST")) {
      return { state: "missing", id };
    }
    if (response.status !== 200) return { state: "unavailable" };
    const body = await response.json();
    const parsed = wirePost.safeParse(body?.data);
    if (body?.success !== true || !parsed.success) return { state: "unavailable" };
    const post = parsed.data;
    if (post.id !== undefined && post.id !== id) return { state: "unavailable" };
    return { state: "ready", post };
  } catch {
    return { state: "unavailable" };
  }
}

export async function fetchLostDetail(id: string): Promise<LostResult> {
  const result = await fetchPublicPost(id);
  if (result.state !== "ready") return result;
  const { post } = result;
  return {
    state: "ready", id,
    post: {
      title: excerpt(post.title, 255),
      description: excerpt(post.description, 220),
      missingAnimalStatus: post.missingAnimalStatus,
      image: post.imageUrls.map(({ image }) => publicPhoto(sharePhotoSrc(id, image))).find(Boolean) ?? null,
    },
  };
}

// Keep the summary within the same request. An oversized photo URL or escaped
// text must not force a second upstream read after the HTTP status is decided.
export function encodeLostResult(result: PublicResult): string {
  const encode = (value: PublicResult) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const encoded = encode(result);
  if (encoded.length <= MAX_HEADER_LENGTH || result.state === "missing") return encoded;
  return encode({
    ...result,
    post: {
      ...result.post,
      title: excerpt(result.post.title, 160),
      description: excerpt(result.post.description, 120),
      image: null,
    },
  });
}

export function readLostResult(id: string, value: string | null): PublicResult | null {
  if (!value || value.length > MAX_HEADER_LENGTH || !isLostId(id)) return null;
  try {
    const result = publicResult.safeParse(JSON.parse(Buffer.from(value, "base64url").toString()));
    return result.success && result.data.id === id ? result.data : null;
  } catch {
    return null;
  }
}
