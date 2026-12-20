type RegionLink = { orgCd: string; slug: string };

// IndexNow runs without installing app dependencies. Keep this projection self-contained.
export function regionLinks(rows: unknown, parentCode?: string): RegionLink[] {
  if (!Array.isArray(rows)) return [];

  const links: RegionLink[] = [];
  for (const row of rows) {
    if (typeof row?.orgCd !== "string" || typeof row.orgdownNm !== "string") continue;
    const orgCd = row.orgCd.trim();
    const name = row.orgdownNm.trim();
    if (!orgCd || /^(null|undefined)$/i.test(orgCd)) continue;
    if (!/^[가-힣A-Za-z0-9 ·-]+$/.test(name) || /^(null|undefined)$/i.test(name)) continue;
    // A district can omit its parent code. If provided, it must match the requested province.
    if (parentCode !== undefined && row.uprCd != null && row.uprCd !== parentCode) continue;
    links.push({ orgCd, slug: encodeURIComponent(name) });
  }
  return links;
}
