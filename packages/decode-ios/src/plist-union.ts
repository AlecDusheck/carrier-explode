/** Two copies of one flat plist as one XML plist with every key of both, for copies that differ only by keys one lacks. */

import { compareUtf8 } from "@carrier-explode/binary";
import { isPlistDict, parsePlist, type PlistValue } from "./plist.ts";

type Scalar = string | number | boolean;

const isScalar = (v: PlistValue): v is Scalar =>
	typeof v === "string" || typeof v === "number" || typeof v === "boolean";

function scalars(bytes: Uint8Array, name: string): ReadonlyMap<string, Scalar> {
	const dict = parsePlist(bytes);
	if (!isPlistDict(dict)) throw new Error(`${name}: not a dictionary`);
	return new Map(
		Object.entries(dict).map(([k, v]) => {
			if (!isScalar(v)) throw new Error(`${name}: ${k} is not a string, number or boolean`);
			return [k, v];
		}),
	);
}

const escapeXml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const element = (v: Scalar): string =>
	typeof v === "boolean"
		? v
			? "<true/>"
			: "<false/>"
		: typeof v === "number"
			? Number.isInteger(v)
				? `<integer>${v}</integer>`
				: `<real>${v}</real>`
			: `<string>${escapeXml(v)}</string>`;

export function unionPlists(a: Uint8Array, b: Uint8Array, name: string): Uint8Array {
	const merged = new Map(scalars(a, name));
	for (const [k, v] of scalars(b, name)) {
		const held = merged.get(k);
		if (held !== undefined && held !== v)
			throw new Error(`${name}: ${k} is ${String(held)} in one copy, ${String(v)} in another`);
		merged.set(k, v);
	}
	const body = [...merged]
		.toSorted(([x], [y]) => compareUtf8(x, y))
		.map(([k, v]) => `\t<key>${escapeXml(k)}</key>\n\t${element(v)}\n`)
		.join("");
	return new TextEncoder().encode(
		`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n${body}</dict>\n</plist>\n`,
	);
}
