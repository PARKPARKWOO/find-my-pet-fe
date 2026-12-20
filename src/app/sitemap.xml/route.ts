import sitemap from "@/lib/publicSitemap";

export const dynamic = "force-dynamic";

function xml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export async function GET() {
  try {
    const entries = await sitemap();
    const rows = entries.map(({ url, lastModified, changeFrequency, priority }) => {
      const modified = lastModified instanceof Date ? lastModified.toISOString() : lastModified;
      return [
        "<url><loc>" + xml(url) + "</loc>",
        modified && "<lastmod>" + xml(modified) + "</lastmod>",
        changeFrequency && "<changefreq>" + changeFrequency + "</changefreq>",
        priority != null && "<priority>" + priority + "</priority>",
        "</url>",
      ].filter(Boolean).join("");
    });
    return new Response([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...rows,
      "</urlset>",
    ].join("\n"), {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch {
    console.warn("[sitemap] incomplete collection; retry required");
    return new Response("Sitemap temporarily unavailable", {
      status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    });
  }
}
