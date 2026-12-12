import fs from "node:fs";
import path from "node:path";
import type {
	PickedBundle,
	PickedBusiness,
	PickedPersona,
	PickedQuery,
} from "./types";

export function resolvePickedRoot(): string {
	const candidates = [
		process.cwd(),
		path.resolve(process.cwd(), ".."),
		path.resolve(process.cwd(), "..", ".."),
		path.resolve(process.cwd(), "..", "..", ".."),
	];

	for (const candidate of candidates) {
		if (
			fs.existsSync(path.join(candidate, "stages")) &&
			fs.existsSync(path.join(candidate, "AGENTS.md"))
		) {
			return candidate;
		}
	}

	throw new Error(
		`Could not locate PICKED workspace root from cwd=${process.cwd()}`,
	);
}

export function resolveStagesRoot(): string {
	return path.join(resolvePickedRoot(), "stages");
}

export function ensurePickedEnv(): void {
	const envPath = path.join(resolvePickedRoot(), ".env");
	if (!fs.existsSync(envPath)) return;
	const raw = fs.readFileSync(envPath, "utf8");
	for (const line of raw.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		const idx = trimmed.indexOf("=");
		if (idx <= 0) continue;
		const key = trimmed.slice(0, idx).trim();
		const val = trimmed.slice(idx + 1).trim();
		if (key && process.env[key] === undefined) {
			process.env[key] = val;
		}
	}
}

function readJsonIfExists<T>(filePath: string): T | null {
	if (!fs.existsSync(filePath)) return null;
	try {
		return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
	} catch {
		return null;
	}
}

export function loadPickedBundle(): PickedBundle {
	ensurePickedEnv();
	const stagesRoot = resolveStagesRoot();
	const stage01Out = path.join(
		stagesRoot,
		"01_business-and-intents",
		"output",
	);
	const bundlePath = path.join(
		stagesRoot,
		"05_action-plan-and-dashboard",
		"output",
		"demo-bundle.json",
	);

	const stage01Biz = readJsonIfExists<PickedBusiness>(
		path.join(stage01Out, "business.json"),
	);
	const stage01Personas =
		readJsonIfExists<PickedPersona[]>(path.join(stage01Out, "personas.json")) ??
		[];
	const stage01Queries =
		readJsonIfExists<PickedQuery[]>(path.join(stage01Out, "queries.json")) ?? [];

	const bundle = readJsonIfExists<PickedBundle>(bundlePath);

	if (bundle && (!stage01Biz || bundle.business.id === stage01Biz.id)) {
		return bundle;
	}

	const fallbackBiz: PickedBusiness = stage01Biz ?? {
		id: "unconfigured",
		name: "Configure Business",
		websiteUrl: "",
		category: "",
		city: "",
		neighborhood: "",
		description: "",
		competitors: [],
	};

	return {
		generatedAt: "",
		business: fallbackBiz,
		personas: stage01Personas,
		queries: stage01Queries,
		overview: {
			aiVisibilityPct: 0,
			mentionRatePct: 0,
			recommendedCount: 0,
			totalQueries: 0,
			averagePosition: null,
			topCompetitor: null,
			whatsHappening: "",
			topAction: null,
		},
		competitors: [],
		aiResults: [],
		olostep: {
			map: null,
			searchesCount: 0,
			answersCount: 0,
			scrapesCount: 0,
			evidence: [],
			gapExplanations: [],
		},
		customerJourneys: [],
		actions: [],
	};
}

export interface StageCheckStatus {
	stage: string;
	label: string;
	passed: boolean;
	summary: string;
}

export function readAllStageChecks(): StageCheckStatus[] {
	const stagesRoot = resolveStagesRoot();
	let bundle: PickedBundle | null = null;
	try {
		bundle = loadPickedBundle();
	} catch {
		bundle = null;
	}

	const hasPass = (stageDir: string) => {
		const p = path.join(stagesRoot, stageDir, "output", "check.md");
		if (!fs.existsSync(p)) return false;
		const first = fs.readFileSync(p, "utf8").trim().split(/\r?\n/)[0] ?? "";
		return first.trim() === "pass";
	};

	const receiptPath = path.join(
		stagesRoot,
		"06_monitoring-and-alerts",
		"output",
		"alert-receipt.json",
	);
	let receiptInfo: { recipient?: string; sentAt?: string } | null = null;
	if (fs.existsSync(receiptPath)) {
		try {
			receiptInfo = JSON.parse(fs.readFileSync(receiptPath, "utf8"));
		} catch {
			receiptInfo = null;
		}
	}

	const journey = bundle?.customerJourneys?.[0];
	const hasDiscovery = (bundle?.aiResults.length ?? 0) > 0;
	const hasInvestigation = (bundle?.olostep.evidence.length ?? 0) > 0;
	const hasActions = (bundle?.actions.length ?? 0) > 0;
	const enginesCount = new Set(bundle?.aiResults.map((r) => r.engine) ?? []).size;

	return [
		{
			stage: "01_business-and-intents",
			label: "Business Profile",
			passed: hasPass("01_business-and-intents"),
			summary: bundle?.business.id && bundle.business.id !== "unconfigured"
				? `${bundle.business.name} · ${bundle.queries.length} customer queries`
				: "Ready for setup",
		},
		{
			stage: "02_ai-discovery",
			label: "AI Search Checks",
			passed: hasPass("02_ai-discovery") && hasDiscovery,
			summary: hasDiscovery && bundle
				? `${bundle.overview.recommendedCount}/${bundle.overview.totalQueries} picked across ${enginesCount || 1} engine${enginesCount === 1 ? "" : "s"}`
				: "Not run yet",
		},
		{
			stage: "03_olostep-investigation",
			label: "Competitor Web Research",
			passed: hasPass("03_olostep-investigation") && hasInvestigation,
			summary: hasInvestigation && bundle
				? `${bundle.olostep.evidence.length} live sources · ${bundle.olostep.gapExplanations.length} gap findings`
				: "Not run yet",
		},
		{
			stage: "04_customer-journey",
			label: "Website Walkthrough",
			passed: hasPass("04_customer-journey") && Boolean(journey),
			summary: journey
				? journey.goalCompleted
					? "Smooth checkout path"
					: `${journey.frictionPoints.length} friction ${journey.frictionPoints.length === 1 ? "blocker" : "blockers"} found`
				: "Not run yet",
		},
		{
			stage: "05_action-plan-and-dashboard",
			label: "Action Plan",
			passed: hasPass("05_action-plan-and-dashboard") && hasActions,
			summary: hasActions && bundle
				? `${bundle.actions.length} prioritized recommendations`
				: "Not run yet",
		},
		{
			stage: "06_monitoring-and-alerts",
			label: "WhatsApp Alerts",
			passed: hasPass("06_monitoring-and-alerts"),
			summary: receiptInfo?.sentAt
				? "Last alert delivered"
				: "Optional live alerts",
		},
	];
}
