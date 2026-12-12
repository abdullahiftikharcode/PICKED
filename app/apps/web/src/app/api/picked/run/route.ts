import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
	ensurePickedEnv,
	readAllStageChecks,
	resolvePickedRoot,
} from "@/lib/picked/load-bundle";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RunState = {
	running: boolean;
	stage: string | null;
	startedAt: string | null;
	finishedAt: string | null;
	error: string | null;
	log: string[];
};

const runState: RunState = {
	running: false,
	stage: null,
	startedAt: null,
	finishedAt: null,
	error: null,
	log: [],
};

export async function GET() {
	return NextResponse.json({
		...runState,
		stageChecks: readAllStageChecks(),
	});
}

export async function POST(request: Request) {
	if (runState.running) {
		return NextResponse.json(
			{ error: `Already running ${runState.stage}` },
			{ status: 409 },
		);
	}

	ensurePickedEnv();
	const pickedRoot = resolvePickedRoot();
	const body = (await request.json().catch(() => ({}))) as {
		providers?: string[];
		refreshDiscovery?: boolean;
		refreshOlostep?: boolean;
		refreshJourney?: boolean;
	};

	const providers = (
		body.providers?.length
			? body.providers
			: ["chatgpt", "perplexity", "gemini"]
	).join(",");
	const agentDir = path.join(pickedRoot, "app", "apps", "agent");
	const pyBin = process.env.CAMOUFOX_PYTHON_BIN || "python";

	runState.running = true;
	runState.stage = "pipeline";
	runState.startedAt = new Date().toISOString();
	runState.finishedAt = null;
	runState.error = null;
	runState.log = [`Starting PICKED pipeline (providers=${providers})...`];

	const runStep = (label: string, cmd: string, args: string[], cwd: string) =>
		new Promise<void>((resolve, reject) => {
			runState.stage = label;
			runState.log.push(`> ${label}: ${cmd} ${args.join(" ")}`);
			const child = spawn(cmd, args, {
				cwd,
				env: {
					...process.env,
					CAMOUFOX_PYTHON_BIN: pyBin,
					CAMOUFOX_HEADLESS_MODE: process.env.CAMOUFOX_HEADLESS_MODE || "headless",
				},
				shell: process.platform === "win32",
			});
			child.stdout?.on("data", (d) => {
				for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
					runState.log.push(line);
					if (runState.log.length > 80) runState.log.shift();
				}
			});
			child.stderr?.on("data", (d) => {
				for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
					runState.log.push(line);
					if (runState.log.length > 80) runState.log.shift();
				}
			});
			child.on("error", reject);
			child.on("exit", (code) => {
				if (code === 0) resolve();
				else reject(new Error(`${label} exited with code ${code}`));
			});
		});

	void (async () => {
		try {
			const discoverArgs = [
				"--loader",
				"ts-node/esm",
				"src/picked-discover.ts",
				`--providers=${providers}`,
				...(body.refreshDiscovery ? ["--refresh"] : []),
			];
			await runStep("AI search discovery", "node", discoverArgs, agentDir);

			const oloArgs = [
				"-u",
				path.join(pickedRoot, "services", "investigate_competitor_gap.py"),
				...(body.refreshOlostep ? ["--refresh"] : []),
			];
			await runStep("Web competitor investigation", pyBin, oloArgs, pickedRoot);

			if (body.refreshJourney || !fs.existsSync(path.join(pickedRoot, "stages", "04_customer-journey", "output", "journey-results.json"))) {
				const jArgs = [
					"-u",
					path.join(pickedRoot, "services", "simulate_customer_journey.py"),
					"--refresh",
				];
				await runStep("Customer journey walkthrough", pyBin, jArgs, pickedRoot);
			}

			await runStep(
				"Action plan generation",
				pyBin,
				["-u", path.join(pickedRoot, "services", "build_action_plan.py")],
				pickedRoot,
			);
			runState.log.push("Pipeline complete. Reload dashboard views to inspect updated outputs.");
		} catch (err) {
			runState.error = err instanceof Error ? err.message : String(err);
			runState.log.push(`ERROR: ${runState.error}`);
		} finally {
			runState.running = false;
			runState.finishedAt = new Date().toISOString();
		}
	})();

	return NextResponse.json({ started: true });
}
