/** iOS builds for some phones beside everyone's: device lists are those of the indexed builds. */

import { describe, expect, it } from "vitest";

import { iosBuildLines, MAIN_LINE, previousRelease, type ReleaseDevices } from "../src/index.ts";

const IPHONE_15_TO_17 = [
	"iPhone17,4",
	"iPhone17,3",
	"iPhone17,2",
	"iPhone17,1",
	"iPhone16,2",
	"iPhone16,1",
	"iPhone15,5",
	"iPhone15,4",
];
const IPHONE_15_TO_18 = [
	"iPhone18,4",
	"iPhone18,3",
	"iPhone18,2",
	"iPhone18,1",
	"iPhone17,5",
	...IPHONE_15_TO_17,
];
const IPHONE_15_TO_19 = ["iPhone19,7", "iPhone19,3", "iPhone19,2", "iPhone18,5", ...IPHONE_15_TO_18];

const build = (
	id: string,
	version: string,
	released: string,
	devices: readonly string[],
): ReleaseDevices => ({
	id,
	version,
	released,
	patch: null,
	devices,
});

const BUILDS = [
	build("24B91020", "27.2", "2026-10-26", ["iPhone19,4"]),
	build("24B119", "27.2", "2026-10-26", IPHONE_15_TO_19),
	build("24A94425", "27.1", "2026-10-22", ["iPhone19,4"]),
	build("24B5110a", "27.2 beta 4", "2026-10-13", IPHONE_15_TO_19),
	build("24A446", "27.0.1", "2026-09-28", IPHONE_15_TO_19),
	build("23D8133", "26.3.1", "2026-03-04", ["iPhone18,5", ...IPHONE_15_TO_18]),
	build("23D127", "26.3", "2026-02-11", IPHONE_15_TO_18),
	build("23F81", "26.5.1", "2026-06-01", [
		"iPhone18,5",
		"iPhone18,4",
		"iPhone18,3",
		"iPhone18,2",
		"iPhone18,1",
	]),
	build("23F77", "26.5", "2026-05-11", ["iPhone18,5", ...IPHONE_15_TO_18]),
	build("23A345", "26.0", "2025-09-18", ["iPhone18,2", "iPhone18,1"]),
	build("23A341", "26.0", "2025-09-15", IPHONE_15_TO_18),
	build("22D82", "18.3.2", "2025-03-11", IPHONE_15_TO_17),
	build("22D8082", "18.3.2", "2025-03-11", ["iPhone17,5"]),
	build("22D8075", "18.3.1", "2025-02-19", ["iPhone17,5"]),
	build("22D72", "18.3.1", "2025-02-10", IPHONE_15_TO_17),
];

const linesOf = (id: string): readonly string[] => {
	const b = BUILDS.find((x) => x.id === id);
	if (b === undefined) throw new Error(id);
	return iosBuildLines(b, BUILDS);
};

const previous = (id: string): string | null => previousRelease("ios", BUILDS, id);

describe("iOS builds", () => {
	it("puts a build for phones an earlier or same-day build of its major for more phones leaves out on its phones' lines", () => {
		expect(linesOf("24B91020")).toEqual(["iPhone19,4"]);
		expect(linesOf("24A94425")).toEqual(["iPhone19,4"]);
		expect(linesOf("22D8082")).toEqual(["iPhone17,5"]);
		expect(linesOf("22D8075")).toEqual(["iPhone17,5"]);
		// A build for some of the phones an earlier one served is everyone's on those phones.
		for (const id of [
			"24B119",
			"24B5110a",
			"23D8133",
			"23D127",
			"23F81",
			"23A345",
			"23A341",
			"22D82",
			"22D72",
		])
			expect(linesOf(id)).toEqual([MAIN_LINE]);
	});

	it("compares a general build with the general one before it, a phone's build with the one before it its phones had", () => {
		expect(previous("24B119")).toBe("24B5110a");
		expect(previous("24B91020")).toBe("24A94425");
		expect(previous("24A94425")).toBe("24A446");
		expect(previous("23A345")).toBe("23A341");
		expect(previous("23F81")).toBe("23F77");
		expect(previous("22D82")).toBe("22D72");
		expect(previous("22D8082")).toBe("22D8075");
		expect(previous("22D8075")).toBe("22D72");
	});

	it("keeps a general build that drops a phone general, beside that phone's own build", () => {
		const builds = [
			build("25D50", "27.3", "2027-01-20", ["iPhone19,4", ...IPHONE_15_TO_19]),
			build("25D60", "27.3.1", "2027-02-10", IPHONE_15_TO_19),
			build("25D6050", "27.3.1", "2027-02-10", ["iPhone19,4"]),
		];
		const lines = (i: number): readonly string[] => {
			const b = builds[i];
			if (b === undefined) throw new Error(`${i}`);
			return iosBuildLines(b, builds);
		};
		expect([lines(0), lines(1), lines(2)]).toEqual([[MAIN_LINE], [MAIN_LINE], ["iPhone19,4"]]);
		expect(previousRelease("ios", builds, "25D60")).toBe("25D50");
		expect(previousRelease("ios", builds, "25D6050")).toBe("25D50");
	});
});
