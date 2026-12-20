export function isShelterId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id) &&
    !["region", "sido", "sigungu"].includes(id);
}
