/**
 * PICKED Stage 02 runner — asks ChatGPT, Perplexity and Gemini the Stage 01
 * customer queries and scores each answer via @picked/services runAnalysis,
 * writing Stage 02 ICM output contracts.
 *
 * Collectors:
 *   --collector=olostep (default) — Olostep AI-engine parsers
 *     (@olostep/chatgpt-results, @olostep/perplexity-results, @olostep/gemini-results).
 *     No local browser needed; answers come back with their cited sources.
 *   --collector=browser — PICKED's Camoufox/Playwright browser runners.
 *
 * Other flags: --providers=chatgpt,perplexity,gemini  --refresh
 *   --queries=q-01,q-02 (limit to these query ids)  --olostep-mode=auto|scrape|batch
 *   --from-raw (re-score cached Olostep answers without new Olostep calls)
 *   --country=PK (where Olostep asks from; default: business.countryCode, else US)
 *   --olostep-retries=N (extra free batch rounds for items Olostep failed; default 1)
 */
import "./load-root-env.js";
import "./env.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runAnalysis } from "@picked/services";
import type { BrandAnalysisResult, Provider, Source } from "@picked/types";
import { createAgent } from "./core/createAgent.js";
import { executePrompt } from "./core/prompt-runner/executePrompt.js";
import {
	estimateCredits,
	fetchAnswersViaOlostep,
	isOlostepEngine,
	mapWithConcurrency,
	type OlostepAnswer,
	type OlostepJob,
	type OlostepMode,
} from "./olostep-discover.js";

type Business = {
	id: string;
	name: string;
	websiteUrl: string;
	category: string;
	city: string;
	neighborhood?: string;
	/** ISO 3166-1 alpha-2 country the customers are in; Olostep asks from there. */
	countryCode?: string;
	competitors: string[];
};

type IntentQuery = {
	id: string;
	text: string;
	category: string;
	personaId?: string;
};

type Citation = {
	url: string;
	domain: string;
	title?: string;
	relevance?: number;
};

type AIResult = {
	id: string;
	businessId: string;
	queryId: string;
	queryText: string;
	queryCategory: string;
	engine: "chatgpt" | "perplexity" | "gemini";
	rawAnswer: string;
	businessMentioned: boolean;
	recommended: boolean;
	position: number | null;
	competitors: string[];
	competitorDetails: Array<{
		name: string;
		domain: string | null;
		visibility: number;
		sentiment: number;
		rankPosition: number | null;
		isRecommended: boolean;
	}>;
	citations: Citation[];
	analysis: BrandAnalysisResult;
	collectedAt: string;
	collector?: "olostep" | "browser";
	olostep?: {
		parser: string;
		via: "scrape" | "batch";
		requestId: string | null;
		requestUrl: string;
		/** ISO country Olostep asked from. */
		country: string;
	};
	places?: string[];
	searchTrace?: string[];
};

type Engine = AIResult["engine"];

function errorChain(err: unknown): string {
	const chain: string[] = [];
	for (let e: unknown = err; e && chain.length < 4; e = (e as { cause?: unknown }).cause) {
		chain.push(e instanceof Error ? e.message : String(e));
	}
	return chain.join(" <- ");
}

// Three tries (waits of 15 s and 30 s) ride out a per-minute limit without stalling on a daily one.
async function withRateLimitRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
	for (let attempt = 1; ; attempt++) {
		try {
			return await fn();
		} catch (err) {
			if (attempt >= attempts || !/\b429\b/.test(errorChain(err))) throw err;
			const waitMs = 15_000 * attempt;
			console.warn(`[score] model rate limit (429); retrying in ${waitMs / 1000}s (attempt ${attempt + 1}/${attempts})`);
			await new Promise((r) => setTimeout(r, waitMs));
		}
	}
}

function buildRecord(
	business: Business,
	q: IntentQuery,
	engine: Engine,
	response: string,
	sources: Source[],
	analysis: BrandAnalysisResult,
	extra: Partial<AIResult> = {},
): AIResult {
	return {
		id: `${q.id}-${engine}`,
		businessId: business.id,
		queryId: q.id,
		queryText: q.text,
		queryCategory: q.category,
		engine,
		rawAnswer: response,
		businessMentioned: analysis.presence.mentioned,
		recommended: isBusinessRecommended(analysis),
		position: analysis.position.rankPosition,
		competitors: analysis.competitors.map((c) => c.name),
		competitorDetails: analysis.competitors,
		citations: mapSources(sources),
		analysis,
		collectedAt: new Date().toISOString(),
		...extra,
	};
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..", "..", "..");
const stage01Out = path.join(repoRoot, "stages", "01_business-and-intents", "output");
const stage02Out = path.join(repoRoot, "stages", "02_ai-discovery", "output");

function ensureStage01Passed(): void {
	const checkFile = path.join(stage01Out, "check.md");
	if (!fs.existsSync(checkFile)) {
		throw new Error("Missing Stage 01 check.md");
	}
	const firstLine = fs.readFileSync(checkFile, "utf8").split(/\r?\n/)[0]?.trim();
	if (firstLine !== "pass") {
		throw new Error(`Stage 01 check did not pass: ${firstLine}`);
	}
}

function toDomain(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function mapSources(sources: Source[]): Citation[] {
	const seen = new Set<string>();
	const out: Citation[] = [];
	for (const s of sources) {
		const url = (s.url || "").trim();
		if (!url || seen.has(url)) continue;
		seen.add(url);
		out.push({
			url,
			domain: s.domain || toDomain(url),
			title: s.title || undefined,
		});
	}
	return out;
}

function isBusinessRecommended(analysis: BrandAnalysisResult): boolean {
	const rec = analysis.recommendation.type;
	return (
		rec === "top_pick" ||
		rec === "strong_alternative" ||
		rec === "conditional"
	);
}

function buildVisibilitySummary(business: Business, results: AIResult[]) {
	const totalRuns = results.length;
	const mentionedCount = results.filter((r) => r.businessMentioned).length;
	const recommendedRuns = results.filter((r) => r.recommended);
	const recommendedCount = recommendedRuns.length;
	const rankedRuns = recommendedRuns.filter(
		(r) => typeof r.position === "number" && r.position > 0,
	);
	const averagePosition =
		rankedRuns.length > 0
			? Number(
					(
						rankedRuns.reduce((sum, r) => sum + (r.position ?? 0), 0) /
						rankedRuns.length
					).toFixed(2),
				)
			: null;

	// Competitor pressure: how often each competitor appears and beats target
	const compStats = new Map<
		string,
		{
			name: string;
			appearances: number;
			beatTargetCount: number;
			recommendedCount: number;
			rankSum: number;
			rankCount: number;
			sentimentSum: number;
		}
	>();

	for (const r of results) {
		const targetPos = r.position;
		for (const c of r.competitorDetails) {
			const key = c.name.trim();
			if (!key || key.toLowerCase() === business.name.toLowerCase()) continue;
			const entry = compStats.get(key) ?? {
				name: key,
				appearances: 0,
				beatTargetCount: 0,
				recommendedCount: 0,
				rankSum: 0,
				rankCount: 0,
				sentimentSum: 0,
			};
			entry.appearances += 1;
			if (c.isRecommended) entry.recommendedCount += 1;
			entry.sentimentSum += c.sentiment;
			if (typeof c.rankPosition === "number") {
				entry.rankSum += c.rankPosition;
				entry.rankCount += 1;
			}
			const beatsTarget =
				targetPos === null
					? c.isRecommended || c.rankPosition !== null
					: typeof c.rankPosition === "number" && c.rankPosition < targetPos;
			if (beatsTarget) entry.beatTargetCount += 1;
			compStats.set(key, entry);
		}
	}

	const competitorPressure = Array.from(compStats.values())
		.map((c) => ({
			name: c.name,
			appearances: c.appearances,
			shareRate: totalRuns > 0 ? Number((c.appearances / totalRuns).toFixed(3)) : 0,
			beatTargetCount: c.beatTargetCount,
			recommendedCount: c.recommendedCount,
			avgPosition:
				c.rankCount > 0 ? Number((c.rankSum / c.rankCount).toFixed(2)) : null,
			avgSentiment:
				c.appearances > 0 ? Math.round(c.sentimentSum / c.appearances) : 0,
		}))
		.sort(
			(a, b) =>
				b.beatTargetCount - a.beatTargetCount || b.appearances - a.appearances,
		);

	// Source influence
	const sourceMap = new Map<
		string,
		{ url: string; domain: string; title?: string; count: number; winningCompetitorCount: number }
	>();
	for (const r of results) {
		const targetLost = !r.recommended || (r.position !== null && r.position > 1);
		for (const cit of r.citations) {
			const existing = sourceMap.get(cit.url) ?? {
				url: cit.url,
				domain: cit.domain,
				title: cit.title,
				count: 0,
				winningCompetitorCount: 0,
			};
			existing.count += 1;
			if (targetLost) existing.winningCompetitorCount += 1;
			sourceMap.set(cit.url, existing);
		}
	}

	const sourceInfluence = Array.from(sourceMap.values()).sort(
		(a, b) => b.count - a.count,
	);

	const topCompetitor = competitorPressure[0] ?? null;
	const humanSummary = [
		`Recommended in ${recommendedCount} of ${totalRuns} customer searches (mentioned in ${mentionedCount} of ${totalRuns}).`,
		topCompetitor
			? `${topCompetitor.name} appeared ${topCompetitor.appearances} times and beat ${business.name} ${topCompetitor.beatTargetCount} times.`
			: "No dominant competitor extracted.",
		averagePosition !== null
			? `Average recommendation position for ${business.name}: #${averagePosition}.`
			: `${business.name} was not ranked in recommended lists.`,
	];

	return {
		businessId: business.id,
		businessName: business.name,
		enginesTested: Array.from(new Set(results.map((r) => r.engine))),
		totalRuns,
		mentionedCount,
		recommendedCount,
		mentionRate: totalRuns > 0 ? Number((mentionedCount / totalRuns).toFixed(3)) : 0,
		recommendationRate:
			totalRuns > 0 ? Number((recommendedCount / totalRuns).toFixed(3)) : 0,
		averagePosition,
		competitorPressure,
		sourceInfluence,
		humanSummary,
		collectedAt: new Date().toISOString(),
	};
}

async function main(): Promise<void> {
	ensureStage01Passed();

	const business = JSON.parse(
		fs.readFileSync(path.join(stage01Out, "business.json"), "utf8"),
	) as Business;
	const queries = JSON.parse(
		fs.readFileSync(path.join(stage01Out, "queries.json"), "utf8"),
	) as IntentQuery[];

	const argValue = (name: string): string | undefined =>
		process.argv
			.find((a) => a.startsWith(`--${name}=`))
			?.slice(name.length + 3);
	const refresh = process.argv.includes("--refresh");
	const fromRaw = process.argv.includes("--from-raw");
	const collector = (argValue("collector") ??
		process.env.PICKED_DISCOVERY_COLLECTOR ??
		"olostep") as "olostep" | "browser";
	const providersArg = argValue("providers");
	const engines = (
		providersArg
			? providersArg.split(",")
			: collector === "olostep"
				? ["chatgpt", "perplexity", "gemini"]
				: ["chatgpt"]
	)
		.map((e) => e.trim())
		.filter(Boolean) as Engine[];
	const onlyIds = argValue("queries")
		?.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const targetQueries = onlyIds?.length
		? queries.filter((q) => onlyIds.includes(q.id))
		: queries;
	const queryById = new Map(queries.map((q) => [q.id, q]));

	const resultsPath = path.join(stage02Out, "ai-results.json");
	const existingResults: AIResult[] = fs.existsSync(resultsPath)
		? (JSON.parse(fs.readFileSync(resultsPath, "utf8")) as AIResult[])
		: [];

	// Keep cached answers for this business's current queries. Pairs this run
	// refreshes are re-collected but keep their old answer until a new one is scored.
	const resultsByKey = new Map<string, AIResult>();
	for (const item of existingResults) {
		const current = queryById.get(item.queryId);
		if (!current || current.text !== item.queryText) continue;
		if (item.businessId !== business.id) continue;
		resultsByKey.set(`${item.queryId}::${item.engine}`, item);
	}
	const refreshKeys = new Set<string>(
		refresh
			? engines.flatMap((e) => targetQueries.map((q) => `${q.id}::${e}`))
			: [],
	);
	const needsRun = (key: string) =>
		refreshKeys.has(key) || !resultsByKey.has(key);

	const brandDomain = toDomain(business.websiteUrl);

	const failedEngines: string[] = [];

	if (collector === "olostep") {
		await collectViaOlostep({
			business,
			brandDomain,
			engines,
			targetQueries,
			queryById,
			resultsByKey,
			resultsPath,
			fromRaw,
			needsRun,
			mode: (argValue("olostep-mode") ??
				process.env.PICKED_OLOSTEP_MODE ??
				"auto") as OlostepMode,
			country: (
				argValue("country") ??
				process.env.PICKED_OLOSTEP_COUNTRY ??
				business.countryCode ??
				"US"
			).toUpperCase(),
			batchRetries: Number(argValue("olostep-retries") ?? 1),
			failedEngines,
		});
	}

	for (const engine of collector === "browser" ? engines : []) {
		const pending = targetQueries.filter((q) => needsRun(`${q.id}::${engine}`));
		if (pending.length === 0) {
			console.log(`[${engine}] all ${queries.length} queries already cached.`);
			continue;
		}

		for (const q of pending) {
			console.log(`\n[${engine}] Running ${q.id}: ${q.text}`);
			let lastErr: unknown = null;
			for (let attempt = 1; attempt <= 2; attempt++) {
				const { page, cleanup } = await createAgent(engine as Provider);
				try {
					const { response, sources } = await executePrompt(
						page,
						q.text,
						engine as Provider,
					);
					const analysis = await runAnalysis({
						prompt: q.text,
						response,
						brandName: business.name,
						brandDomain,
					});
					const record = buildRecord(
						business,
						q,
						engine,
						response,
						sources,
						analysis,
						{ collector: "browser" },
					);
					resultsByKey.set(`${q.id}::${engine}`, record);
					fs.writeFileSync(
						resultsPath,
						JSON.stringify(Array.from(resultsByKey.values()), null, 2),
					);
					console.log(
						`[${engine}] Saved ${q.id}: mentioned=${record.businessMentioned}, rec=${record.recommended}, pos=${record.position}, comps=${record.competitors.join(", ")}`,
					);
					lastErr = null;
					break;
				} catch (err) {
					lastErr = err;
					console.warn(
						`[${engine}] Attempt ${attempt} failed for ${q.id}:`,
						err instanceof Error ? err.message : err,
					);
				} finally {
					await cleanup();
				}
			}
			if (lastErr) {
				const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
				console.warn(
					`[${engine}] Skipping remaining queries for ${engine} due to error: ${msg}`,
				);
				failedEngines.push(`${engine}: ${msg}`);
				break;
			}
		}
	}

	const allResults = queries.flatMap((q) =>
		Array.from(resultsByKey.values()).filter((x) => x.queryId === q.id),
	);
	if (allResults.length === 0) {
		throw new Error(
			`All AI engines failed (${failedEngines.join("; ") || "no results collected"})`,
		);
	}
	fs.writeFileSync(resultsPath, JSON.stringify(allResults, null, 2));

	const summary = buildVisibilitySummary(business, allResults);
	fs.writeFileSync(
		path.join(stage02Out, "visibility-summary.json"),
		JSON.stringify(summary, null, 2),
	);

	const viaOlostep = allResults.filter((r) => r.collector === "olostep");
	const parsersUsed = Array.from(
		new Set(viaOlostep.map((r) => r.olostep?.parser).filter(Boolean)),
	);
	const checkBody = [
		"pass",
		`Stage 02 verified (${allResults.length} AI results across ${summary.enginesTested.join(", ")}):`,
		...summary.humanSummary.map((line) => `- ${line}`),
		viaOlostep.length > 0
			? `- ${viaOlostep.length} of ${allResults.length} answers collected through Olostep AI-engine parsers (${parsersUsed.join(", ")}), with ${viaOlostep.reduce((n, r) => n + r.citations.length, 0)} cited sources.`
			: "- Answers collected through PICKED browser runners.",
		...(failedEngines.length > 0
			? [`- Not collected this run: ${failedEngines.join("; ")}`]
			: []),
	].join("\n");
	fs.writeFileSync(path.join(stage02Out, "check.md"), checkBody + "\n");
	console.log("\nStage 02 complete -> check.md = pass");
}

type RawEntry = OlostepAnswer;

/**
 * Ask the engines through Olostep, cache every raw parser payload (so scoring can
 * be re-run without spending credits), then score each answer with runAnalysis.
 */
async function collectViaOlostep(ctx: {
	business: Business;
	brandDomain: string;
	engines: Engine[];
	targetQueries: IntentQuery[];
	queryById: Map<string, IntentQuery>;
	resultsByKey: Map<string, AIResult>;
	resultsPath: string;
	fromRaw: boolean;
	needsRun: (key: string) => boolean;
	mode: OlostepMode;
	country: string;
	batchRetries: number;
	failedEngines: string[];
}): Promise<void> {
	const rawPath = path.join(stage02Out, "olostep-ai-raw.json");
	const rawCache: Record<string, RawEntry> = fs.existsSync(rawPath)
		? JSON.parse(fs.readFileSync(rawPath, "utf8"))
		: {};

	const jobs: OlostepJob[] = [];
	const ready: OlostepAnswer[] = [];
	for (const engine of ctx.engines) {
		if (!isOlostepEngine(engine)) {
			ctx.failedEngines.push(`${engine}: no Olostep parser`);
			continue;
		}
		for (const q of ctx.targetQueries) {
			const key = `${q.id}::${engine}`;
			if (!ctx.needsRun(key)) continue;
			const cached = rawCache[key];
			if (ctx.fromRaw && cached && cached.queryText === q.text) {
				ready.push(cached);
				continue;
			}
			jobs.push({ engine, queryId: q.id, queryText: q.text });
		}
	}

	if (jobs.length === 0 && ready.length === 0) {
		console.log("[olostep] all selected engine/query pairs already have results.");
		return;
	}

	if (jobs.length > 0) {
		console.log(
			`[olostep] Asking ${ctx.engines.join(", ")} through Olostep AI-engine parsers from ${ctx.country}: ${jobs.length} queries (~${estimateCredits(jobs)} credits)`,
		);
		const { answers, failures } = await fetchAnswersViaOlostep(jobs, {
			mode: ctx.mode,
			country: ctx.country,
			batchRetries: ctx.batchRetries,
		});
		for (const a of answers) rawCache[`${a.queryId}::${a.engine}`] = a;
		fs.writeFileSync(rawPath, JSON.stringify(rawCache, null, 2));
		console.log(`[olostep] Cached ${answers.length} raw parser answers -> ${rawPath}`);
		for (const f of failures) {
			ctx.failedEngines.push(`${f.engine}/${f.queryId}: ${f.error}`);
		}
		ready.push(...answers);
	}

	// Free-tier model keys rate-limit quickly: score two at a time and back off on HTTP 429.
	await mapWithConcurrency(ready, 2, async (a) => {
		const q = ctx.queryById.get(a.queryId);
		if (!q) return;
		try {
			const analysis = await withRateLimitRetry(() =>
				runAnalysis({
					prompt: q.text,
					response: a.response,
					brandName: ctx.business.name,
					brandDomain: ctx.brandDomain,
				}),
			);
			const record = buildRecord(ctx.business, q, a.engine, a.response, a.sources, analysis, {
				collector: "olostep",
				olostep: {
					parser: a.parser,
					via: a.via,
					requestId: a.olostepId,
					requestUrl: a.requestUrl,
					// Answers cached before the country was recorded were all asked from the US.
					country: a.country ?? "US",
				},
				places: a.places,
				searchTrace: a.searchTrace,
			});
			ctx.resultsByKey.set(`${q.id}::${a.engine}`, record);
			fs.writeFileSync(
				ctx.resultsPath,
				JSON.stringify(Array.from(ctx.resultsByKey.values()), null, 2),
			);
			console.log(
				`[${a.engine}] Saved ${q.id} via Olostep ${a.via}: mentioned=${record.businessMentioned}, rec=${record.recommended}, pos=${record.position}, sources=${record.citations.length}, comps=${record.competitors.slice(0, 4).join(", ")}`,
			);
		} catch (err) {
			// Surface the root cause (e.g. a wrong LLM base URL or key), not just the wrapper.
			const msg = errorChain(err);
			console.warn(`[${a.engine}] Scoring failed for ${q.id}: ${msg}`);
			ctx.failedEngines.push(`${a.engine}/${q.id}: scoring failed (${msg})`);
		}
	});
}

main().catch((err) => {
	console.error("Stage 02 failed:", err);
	process.exit(1);
});
