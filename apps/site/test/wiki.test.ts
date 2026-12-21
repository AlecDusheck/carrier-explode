import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { compile_text } from "mdsvex/compile";

const DIR = "src/wiki";
/** Article path under /wiki (`ios/der-pri`, `credits`) -> its markdown. */
const articles = new Map(
	readdirSync(DIR, { recursive: true, encoding: "utf8" })
		.filter((f) => f.endsWith(".md"))
		.map((f) => [f.slice(0, -3), readFileSync(`${DIR}/${f}`, "utf8")]),
);

/** Article path -> the ids its headings get, as vite.config.ts's `heading_ids` gives them. */
const anchors = new Map(
	await Promise.all(
		[...articles].map(
			async ([path, md]) =>
				[path, new Set((await compile_text(md, { heading_ids: true })).sections.map((s) => s.id))] as const,
		),
	),
);

describe("wiki", () => {
	it("links only to articles and headings that exist", () => {
		for (const [path, md] of articles) {
			for (const [, target = "", hash] of md.matchAll(/\]\(\/wiki\/([^)#]+)(?:#([^)]+))?\)/g)) {
				expect(articles.has(target), `${path} -> ${target}`).toBe(true);
				if (hash) expect(anchors.get(target)?.has(hash), `${path} -> ${target}#${hash}`).toBe(true);
			}
		}
	});
});
