/** Phones: listed by the feed checks, judged for 5G by the index step, read by pickers, features pages and build pages. */

import { and, eq, exists, sql } from "drizzle-orm";

import * as v from "valibot";

import { modemFamilyName, newestFirst, type DeviceCoverage } from "@carrier-explode/schema";
import type { ReleasePlatform } from "@carrier-explode/schema/types";
import { chunks, qualified, run, type IndexDb } from "./db.ts";
import { labelled } from "./labels.ts";
import { devices, modems, phoneStates, profiles, releases, sources } from "./schema.ts";

/** A device as a feed check lists it. */
export type ListedDevice = Omit<typeof devices.$inferSelect, "has5g">;

/**
 * A feed's devices, written where they differ from what is stored. A device keeps the earliest release any check has
 * seen, so one whose first builds the feed has since dropped keeps its first day.
 */
export async function syncDevices(db: IndexDb, listed: readonly ListedDevice[]): Promise<number> {
	const held = new Map((await db.select().from(devices)).map((d) => [d.code, d]));
	const changed = listed.filter((d) => {
		const h = held.get(d.code);
		return (
			h === undefined ||
			d.released < h.released ||
			h.platform !== d.platform ||
			JSON.stringify(h.boards) !== JSON.stringify(d.boards)
		);
	});
	await run(
		db,
		chunks(changed, 4).map((some) =>
			db
				.insert(devices)
				.values(some)
				.onConflictDoUpdate({
					target: devices.code,
					set: {
						platform: sql`excluded.platform`,
						boards: sql`excluded.boards`,
						released: sql`min(${devices.released}, excluded.released)`,
					},
				}),
		),
	);
	return changed.length;
}

/** The index step's judgement of a device's 5G radio, from its newest release's own settings. */
export async function setHas5g(db: IndexDb, code: string, has5g: boolean | null): Promise<boolean> {
	const written = await db
		.update(devices)
		.set({ has5g })
		.where(and(eq(devices.code, code), sql`${devices.has5g} IS NOT ${has5g}`))
		.returning({ code: devices.code });
	return written.length > 0;
}

const shown = {
	code: devices.code,
	name: sql<string>`coalesce(${labelled("device", "name", devices.code)}, ${devices.code})`,
	platform: devices.platform,
	released: sql<string>`${labelled("device", "released", devices.code, devices.released)}`,
	boards: devices.boards,
	has5g: devices.has5g,
};

/** A device as pages show it: named, and released as people corrected it. */
export type ShownDevice = Omit<typeof devices.$inferSelect, "released"> & {
	readonly name: string;
	readonly released: string;
};

function inDeviceOrder(listed: readonly ShownDevice[]): ShownDevice[] {
	const order = newestFirst(listed);
	return listed.toSorted((a, b) => order(a.code, b.code));
}

/** One device, named. */
export function deviceOf(db: IndexDb, code: string): Promise<ShownDevice | undefined> {
	return db.select(shown).from(devices).where(eq(devices.code, code)).get();
}

/** A platform's phones, newest first: for pickers, features pages, build device order and the sitemap. */
export async function deviceList(db: IndexDb, platform: ReleasePlatform): Promise<ShownDevice[]> {
	return inDeviceOrder(await db.select(shown).from(devices).where(eq(devices.platform, platform)));
}

/** A platform's phones some indexed release lists, newest first: the phones phone states are derived for. */
export async function releasedDevices(db: IndexDb, platform: ReleasePlatform): Promise<ShownDevice[]> {
	return inDeviceOrder(
		await db
			.select(shown)
			.from(devices)
			.where(
				and(
					eq(devices.platform, platform),
					sql`EXISTS (SELECT 1 FROM ${releases} r, json_each(r.devices) j
            WHERE r.platform = ${platform} AND j.value = ${qualified(devices, devices.code)})`,
				),
			),
	);
}

/** A platform's phones that read phone states from some source, newest first: the features pages' phones. */
export async function statedDevices(db: IndexDb, platform: ReleasePlatform): Promise<ShownDevice[]> {
	return inDeviceOrder(
		await db
			.select(shown)
			.from(devices)
			.where(
				and(
					eq(devices.platform, platform),
					exists(
						db
							.select({ one: sql`1` })
							.from(phoneStates)
							.where(eq(phoneStates.device, devices.code)),
					),
				),
			),
	);
}

/** How many sources each of a platform's phones reads phone states from. */
export async function statedSourceCounts(
	db: IndexDb,
	platform: ReleasePlatform,
): Promise<Map<string, number>> {
	const rows = await db
		.select({
			device: devices.code,
			sources: sql<number>`(SELECT count(*) FROM ${phoneStates} p WHERE p.device = ${qualified(devices, devices.code)})`,
		})
		.from(devices)
		.where(
			and(
				eq(devices.platform, platform),
				exists(
					db
						.select({ one: sql`1` })
						.from(phoneStates)
						.where(eq(phoneStates.device, devices.code)),
				),
			),
		);
	return new Map(rows.map((r) => [r.device, r.sources]));
}

const coverageRows = v.array(
	v.object({
		device: v.string(),
		family: v.nullable(v.string()),
		label: v.nullable(v.string()),
	}),
);

/**
 * Each of a platform's phones that read phone states: the countries of the profiles it reads (a Galaxy's sales codes'
 * own, not the PLMNs its SIM rules roam on), and the modem family its newest release ships it.
 */
export async function deviceCoverage(db: IndexDb, platform: ReleasePlatform): Promise<DeviceCoverage[]> {
	const family = sql`(SELECT m.family FROM ${modems} m JOIN ${releases} r ON r.platform = m.platform AND r.id = m.release,
    json_each(m.devices) j WHERE m.platform = d.platform AND j.value = d.code ORDER BY r.sort_key DESC LIMIT 1)`;
	const [rows, read, heads] = await Promise.all([
		db.all(sql`SELECT d.code AS device, ${family} AS family, ${labelled("modem", "name", family)} AS label
      FROM ${devices} d WHERE d.platform = ${platform}
        AND EXISTS (SELECT 1 FROM ${phoneStates} p WHERE p.device = d.code)`),
		db
			.select({ device: phoneStates.device, source: phoneStates.source })
			.from(phoneStates)
			.innerJoin(devices, eq(devices.code, phoneStates.device))
			.where(eq(devices.platform, platform)),
		db
			.select({ source: sources.key, iso: profiles.iso })
			.from(sources)
			.innerJoin(profiles, eq(profiles.sha, sources.headSha))
			.where(eq(sources.platform, platform)),
	]);
	const isoOf = new Map(heads.map((h) => [h.source, h.iso]));
	const countries = new Map<string, Set<string>>();
	for (const r of read) {
		const of = countries.get(r.device) ?? new Set<string>();
		for (const iso of isoOf.get(r.source) ?? []) of.add(iso);
		countries.set(r.device, of);
	}
	return v.parse(coverageRows, rows).map((r) => ({
		device: r.device,
		countries: [...(countries.get(r.device) ?? [])].toSorted(),
		modem: r.family === null ? null : modemFamilyName(platform, r.family, r.label),
	}));
}
