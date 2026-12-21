const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export const isPhotoId = (id: string) => uuid.test(id);

// The key is immutable. Never select by position, recover a URL supplied by
// the browser, or reuse a previously issued signature.
export function signedPhotoId(value: string): string | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.origin !== "https://bucket.platformholder.site" || url.username || url.password ||
      url.hash || !url.searchParams.get("X-Amz-Signature") || !url.searchParams.get("X-Amz-Expires")) return null;
  const parts = /^\/[a-z0-9.-]+\/post\/([^/]+)$/.exec(url.pathname);
  return parts && isPhotoId(parts[1]) ? parts[1] : null;
}

export function lostPhotoSrc(id: string, value: string): string {
  const photo = signedPhotoId(value);
  if (photo && /^[A-Za-z0-9_-]{1,100}$/.test(id)) return `/media/lost/${id}/${photo}`;
  // Preserve unsigned legacy URLs. Never pass an unrecognized signing format
  // to metadata, the print sheet or a serialized server component.
  return /[?&]X-Amz-/i.test(value) ? "" : value;
}

export function sharePhotoSrc(id: string, value: string): string {
  const src = lostPhotoSrc(id, value);
  return src.startsWith("/media/lost/") ? "https://findmypet.platformholder.site" + src : src;
}
