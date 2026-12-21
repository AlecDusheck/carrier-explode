/** Builds among their platform's: the lines an iOS build's copies go on, and the build each one's changes are against. */

import { compareReleases, type ReleaseVersion } from "./timeline.ts";
import { MAIN_LINE, type ReleasePlatform } from "./types.ts";

/** A release as its platform's others judge it: what orders it, and the phones it ships to. */
export interface ReleaseDevices extends ReleaseVersion {
	readonly devices: readonly string[];
}

const major = (version: string): string => version.split(".", 1)[0] ?? version;

/**
 * Whether an iOS build is one everyone gets, not a build for some phones beside it: no earlier or same-day build of
 * its major version ships to more phones, none of them its own.
 */
export function generalBuild(build: ReleaseDevices, builds: readonly ReleaseDevices[]): boolean {
	const day = build.released;
	return (
		day === null ||
		!builds.some(
			(o) =>
				o.released !== null &&
				o.released <= day &&
				major(o.version) === major(build.version) &&
				o.devices.length > build.devices.length &&
				!build.devices.some((d) => o.devices.includes(d)),
		)
	);
}

/** The lines an iOS build's copies go on: a general build's the main line, any other's its phones'. */
export function iosBuildLines(
	build: ReleaseDevices,
	builds: readonly ReleaseDevices[],
): readonly [string, ...string[]] {
	const [first, ...rest] = build.devices;
	return first === undefined || generalBuild(build, builds) ? [MAIN_LINE] : [first, ...rest];
}

/**
 * What release `id` is compared with, nearest first: the older releases by version. On iOS, a general build's are the
 * older general builds; a phone's build's are the older builds shipping to all its phones, then the older general builds.
 */
export function comparedWith(
	platform: ReleasePlatform,
	releases: readonly ReleaseDevices[],
	id: string,
): string[] {
	const ordered = releases.toSorted(compareReleases);
	const at = ordered.findIndex((r) => r.id === id);
	const release = ordered[at];
	if (release === undefined) return [];
	const older = ordered.slice(0, at).toReversed();
	if (platform !== "ios") return older.map((o) => o.id);
	const general = older.filter((o) => generalBuild(o, releases));
	const covering = generalBuild(release, releases)
		? []
		: older.filter((o) => release.devices.every((d) => o.devices.includes(d)));
	return [...new Set([...covering, ...general].map((o) => o.id))];
}

/** The release `id`'s changes are against. */
export const previousRelease = (
	platform: ReleasePlatform,
	releases: readonly ReleaseDevices[],
	id: string,
): string | null => comparedWith(platform, releases, id)[0] ?? null;
