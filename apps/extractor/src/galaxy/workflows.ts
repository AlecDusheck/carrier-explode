/** One Galaxy firmware: its CSC and CP members in Worker steps, its AP member's IMS service in the container, then the release. */

import * as v from "valibot";

import { PIPELINES } from "../pipelines.ts";
import { containerStep, finish, refusableStep, UnitWorkflow, type UnitRun } from "../unit.ts";
import type { IndexMessage } from "../indexing.ts";
import { apJob, cp, csc, release } from "./build.ts";

export class GalaxyBuildWorkflow extends UnitWorkflow {
	protected async extract(payload: unknown, r: UnitRun): Promise<readonly IndexMessage[]> {
		const fw = v.parse(PIPELINES["galaxy-build"].params, payload);
		const { fus } = r.env.ENDPOINTS;
		const cscText = await refusableStep(r, "csc", () => csc(fw, fus, r.unit));
		const cpText = await refusableStep(r, "cp", () => cp(fw, fus, r.unit));
		const apText = await containerStep(r, "ap", apJob(fw, fus, cscText));
		return finish(r, "release", async () => {
			await release(fw, cscText, cpText, apText, r.unit);
			return [{ kind: "release", release: { platform: "samsung", id: [fw.build] } }];
		});
	}
}
