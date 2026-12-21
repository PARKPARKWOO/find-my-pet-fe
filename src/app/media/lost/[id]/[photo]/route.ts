import { fetchPublicPost, isLostId } from "@/lib/lostDetail";
import { isPhotoId, signedPhotoId } from "@/lib/lostPhoto";

type Context = { params: Promise<{ id: string; photo: string }> };
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
};

// Coalesce simultaneous carousel/print requests only while the anonymous
// lookup is in flight. Never retain a resolved public permission or URL.
const pending = new Map<string, ReturnType<typeof fetchPublicPost>>();
function lookup(id: string) {
  const active = pending.get(id);
  if (active) return active;
  const result = fetchPublicPost(id, true).finally(() => pending.delete(id));
  pending.set(id, result);
  return result;
}

export async function GET(_request: Request, { params }: Context) {
  const { id, photo } = await params;
  const missing = () => new Response(null, { status: 404, headers });
  if (!isLostId(id) || !isPhotoId(photo)) return missing();
  const result = await lookup(id);
  if (result.state === "unavailable") {
    return new Response(null, { status: 503, headers: { ...headers, "Retry-After": "60" } });
  }
  if (result.state !== "ready") return missing();
  const source = result.post.imageUrls.find(({ image }) => signedPhotoId(image) === photo);
  if (!source) return missing();
  return new Response(null, { status: 307, headers: { ...headers, Location: new URL(source.image).href } });
}
