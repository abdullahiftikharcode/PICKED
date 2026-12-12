import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ensurePickedEnv, loadPickedBundle, resolvePickedRoot } from "@/lib/picked/load-bundle";

/**
 * The PICKED pipeline (Stages 02 to 05, plus the WhatsApp report on scheduled runs).
 * One runner for the Run button and the weekly schedule, so both behave the same.
 */

export type RunTrigger = "manual" | "schedule";

export type RunState = {
	running: boolean;
	stage: string | null;
	startedAt: string | null;
	finishedAt: string | null;
	error: string | null;
	trigger: RunTrigger | null;
	log: string[];
};

export type PipelineOptions = {
	providers?: string[];
	refreshDiscovery?: boolean;
	refreshOlostep?: boolean;
	refreshJourney?: boolean;
	/** Send the WhatsApp report to this number when the run finishes (scheduled runs). */
	sendReport?: { phone: string; language: "en" | "ur" } | null;
	trigger?: RunTrigger;
};

export type HistoryPoint = {
	at: string;
	recommendedCount: number;
	totalQueries: number;
	topRival?: { name: string; recommendedCount: number } | null;
	trigger: RunTrigger;
};

// Route handlers and the instrumentation hook can load this module separately: keep one state per process.
const store = globalThis as unknown as { __pickedRunState?: RunState };
const runState: RunState = (store.__pickedRunState ??= {
	running: false,
	stage: null,
	startedAt: null,
	finishedAt: null,
	error: null,
	trigger: null,
	log: [],
});

export function getRunState(): RunState {
	return runState;
}

export function stage06Dir(): string {
	return path.join(resolvePickedRoot(), "stages", "06_monitoring-and-alerts", "output");
}

export function readHistory(): HistoryPoint[] {
	const file = path.join(stage06Dir(), "history.json");
	try {
		return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as HistoryPoint[]) : [];
	} catch {
		return [];
	}
}

function appendHistory(trigger: RunTrigger): void {
	const bundle = loadPickedBundle();
	const ov = bundle.overview;
	if (!ov.totalQueries) return;
	const history = readHistory();
	history.push({
		at: new Date().toISOString(),
		recommendedCount: ov.recommendedCount,
		totalQueries: ov.totalQueries,
		topRival: ov.topCompetitor
			? { name: ov.topCompetitor.name, recommendedCount: ov.topCompetitor.recommendedCount }
			: null,
		trigger,
	});
	fs.mkdirSync(stage06Dir(), { recursive: true });
	fs.writeFileSync(path.join(stage06Dir(), "history.json"), `${JSON.stringify(history, null, 2)}\n`);
}

/** Keys every stage needs; checked before starting so a run fails in a second, not twenty minutes in. */
export function missingPipelineKeys(): string[] {
	ensurePickedEnv();
	return ["OLOSTEP_API_KEY", "OPENAI_API_KEY"].filter((key) => !process.env[key]?.trim());
}

/** Start the pipeline in the background. Throws when a run is already going or keys are missing. */
export function startPipeline(options: PipelineOptions = {}): void {
	if (runState.running) {
		throw new Error(`Already running ${runState.stage}`);
	}
	const missing = missingPipelineKeys();
	if (missing.length > 0) {
		throw new Error(`Add ${missing.join(" and ")} to the .env file, then restart the dashboard.`);
	}

	const pickedRoot = resolvePickedRoot();
	const trigger = options.trigger ?? "manual";
	const providers = (options.providers?.length ? options.providers : ["chatgpt", "perplexity", "gemini"]).join(",");
	const agentDir = path.join(pickedRoot, "app", "apps", "agent");
	const pyBin = process.env.CAMOUFOX_PYTHON_BIN || "python";

	runState.running = true;
	runState.stage = "pipeline";
	runState.startedAt = new Date().toISOString();
	runState.finishedAt = null;
	runState.error = null;
	runState.trigger = trigger;
	runState.log = [
		`Starting PICKED pipeline (providers=${providers}${trigger === "schedule" ? ", weekly check" : ""})...`,
	];

	const pushLines = (d: Buffer) => {
		for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
			runState.log.push(line);
			if (runState.log.length > 80) runState.log.shift();
		}
	};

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
			child.stdout?.on("data", pushLines);
			child.stderr?.on("data", pushLines);
			child.on("error", reject);
			child.on("exit", (code) => {
				if (code === 0) resolve();
				else reject(new Error(`${label} exited with code ${code}`));
			});
		});

	void (async () => {
		try {
			await runStep(
				"AI search discovery",
				"node",
				[
					"--loader",
					"ts-node/esm",
					"src/picked-discover.ts",
					`--providers=${providers}`,
					...(options.refreshDiscovery ? ["--refresh"] : []),
				],
				agentDir,
			);

			await runStep(
				"Web competitor investigation",
				pyBin,
				[
					"-u",
					path.join(pickedRoot, "services", "investigate_competitor_gap.py"),
					...(options.refreshOlostep ? ["--refresh"] : []),
				],
				pickedRoot,
			);

			if (
				options.refreshJourney ||
				!fs.existsSync(path.join(pickedRoot, "stages", "04_customer-journey", "output", "journey-results.json"))
			) {
				await runStep(
					"Customer journey walkthrough",
					pyBin,
					["-u", path.join(pickedRoot, "services", "simulate_customer_journey.py"), "--refresh"],
					pickedRoot,
				);
			}

			await runStep(
				"AI fix kit",
				pyBin,
				[
					"-u",
					path.join(pickedRoot, "services", "build_fix_kit.py"),
					...(options.refreshOlostep ? ["--refresh"] : []),
				],
				pickedRoot,
			);

			await runStep(
				"Action plan generation",
				pyBin,
				["-u", path.join(pickedRoot, "services", "build_action_plan.py")],
				pickedRoot,
			);

			appendHistory(trigger);

			if (options.sendReport?.phone) {
				try {
					await runStep(
						"WhatsApp report",
						pyBin,
						[
							"-u",
							path.join(pickedRoot, "services", "send_whatsapp_alert.py"),
							options.sendReport.phone,
							...(options.sendReport.language === "ur" ? ["--lang=ur"] : []),
						],
						pickedRoot,
					);
				} catch (err) {
					// The audit itself succeeded; a missing WhatsApp device should not mark it failed.
					runState.log.push(`WhatsApp report not sent: ${err instanceof Error ? err.message : String(err)}`);
				}
			}
			runState.log.push("Pipeline complete. Reload dashboard views to inspect updated outputs.");
		} catch (err) {
			runState.error = err instanceof Error ? err.message : String(err);
			runState.log.push(`ERROR: ${runState.error}`);
		} finally {
			runState.running = false;
			runState.stage = null;
			runState.finishedAt = new Date().toISOString();
		}
	})();
}
