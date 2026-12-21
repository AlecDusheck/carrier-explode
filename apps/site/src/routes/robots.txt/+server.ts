/** Bundle pages are the content; /raw, /compare, a page's view parameters (a version pair, a filter, a search, a page offset) a Pixel's per-build pages and a version as shipped in another build (`70.0@23f81`, near its plain version) are endless, so none is worth a crawl budget. A Pixel's carrier and device pages stay open. */
export function GET({ url }) {
	const body = `User-agent: *
Disallow: /raw/
Disallow: /compare
Disallow: /internal/
Disallow: /android/*/*/*/*
Disallow: /*@
Disallow: /*?*against=
Disallow: /*?*filter=
Disallow: /*?*q=
Disallow: /*?*from=
Disallow: /*?*section=
Disallow: /*?*copy=
Disallow: /*?*show=

Sitemap: ${url.origin}/sitemap.xml
`;
	return new Response(body, { headers: { "content-type": "text/plain" } });
}
