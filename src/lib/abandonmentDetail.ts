import { isShelterId } from "./shelterId";
import { z } from "zod";
import { BASE_URL } from "@/app/constant/api";

// Only the fields shown in public detail HTML cross the proxy boundary.
const text = z.string().nullable().optional();
const photo = text.transform((value) => {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password ? value : null;
});
const notice = z.object({
  desertionNo: z.string(),
  noticeClosed: z.boolean(),
  kindCd: z.string().nullable(),
  filename: photo,
  popfile: photo,
  sexCd: text,
  age: text,
  weight: text,
  specialMark: text,
  happenPlace: text,
  happenDt: text,
  careNm: text,
  careTel: text,
  careAddr: text,
  processState: text,
  noticeSdt: text,
  noticeEdt: text,
  effectiveNoticeEdt: text,
});
const publicResult = z.discriminatedUnion("state", [
  z.object({ state: z.literal("ready"), pet: notice }),
  z.object({ state: z.literal("missing"), id: z.string() }),
]);
type PublicResult = z.infer<typeof publicResult>;
type DetailResult = PublicResult | { state: "unavailable" };

export { isShelterId };

export async function fetchShelterDetail(id: string): Promise<DetailResult> {
  if (!isShelterId(id)) return { state: "missing", id };
  try {
    const response = await fetch(`${BASE_URL}/abandoned-animals/${encodeURIComponent(id)}`, {
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    // The legacy API also uses this specific 400 for a missing record.
    if (response.status === 404 ||
        (response.status === 400 && (await response.json())?.code === "NOT_FOUND_REQUEST")) {
      return { state: "missing", id };
    }
    if (response.status !== 200) return { state: "unavailable" };
    const body = await response.json();
    if (body?.success === true && body.data?.desertionNo === id) {
      const parsed = notice.safeParse(body.data);
      if (parsed.success) return { state: "ready", pet: parsed.data };
    }
  } catch {
    // Transient failures must not imply that a notice has been removed.
  }
  return { state: "unavailable" };
}

// A request-only handoff avoids a second API call and keeps metadata and HTML
// consistent. Fall back to a fresh server read for unusually large payloads.
export const SHELTER_HEADER = "x-fmp-shelter-result";
const MAX_HEADER_LENGTH = 3072;

export function encodeShelterResult(result: PublicResult) {
  const encoded = Buffer.from(JSON.stringify(result)).toString("base64url");
  return encoded.length <= MAX_HEADER_LENGTH ? encoded : null;
}

export function readShelterResult(id: string, value: string | null): PublicResult | null {
  if (!value || value.length > MAX_HEADER_LENGTH || !isShelterId(id)) return null;
  try {
    const parsed = publicResult.safeParse(JSON.parse(Buffer.from(value, "base64url").toString()));
    if (!parsed.success) return null;
    const result = parsed.data;
    const resultId = result.state === "ready" ? result.pet.desertionNo : result.id;
    return resultId === id ? result : null;
  } catch {
    return null;
  }
}
