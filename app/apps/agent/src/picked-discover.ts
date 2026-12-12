/**
 * PICKED Stage 02 runner — executes Stage 01 queries against PICKED's
 * browser providers (default: chatgpt for P0) and scores each response via
 * @picked/services runAnalysis, writing Stage 02 ICM output contracts.
 */
import "./env.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runAnalysis } from "@picked/services";
import type { BrandAnalysisResult, Provider, Source } from "@picked/types";
import { createAgent } from "./core/createAgent.js";
import { executePrompt } from "./core/prompt-runner/executePrompt.js";

type Business = {
	id: string;
	name: string;
	websiteUrl: string;
	category: string;
	city: string;
	neighborhood?: string;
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
};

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

	const refresh = process.argv.includes("--refresh");
	const providersArg = process.argv.find((a) => a.startsWith("--providers="));
	const engines = (
		providersArg
			? providersArg.split("=")[1]!.split(",")
			: ["chatgpt"]
	) as Array<"chatgpt" | "perplexity" | "gemini">;

	const resultsPath = path.join(stage02Out, "ai-results.json");
	const existingResults: AIResult[] =
		!refresh && fs.existsSync(resultsPath)
			? (JSON.parse(fs.readFileSync(resultsPath, "utf8")) as AIResult[])
			: [];

	const resultsByKey = new Map<string, AIResult>();
	for (const item of existingResults) {
		resultsByKey.set(`${item.queryId}::${item.engine}`, item);
	}

	const brandDomain = toDomain(business.websiteUrl);

	const failedEngines: string[] = [];

	for (const engine of engines) {
		const pending = queries.filter(
			(q) => !resultsByKey.has(`${q.id}::${engine}`),
		);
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
					const record: AIResult = {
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
					};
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

	const checkBody = [
		"pass",
		`Stage 02 verified (${allResults.length} AI results across ${summary.enginesTested.join(", ")}):`,
		...summary.humanSummary.map((line) => `- ${line}`),
	].join("\n");
	fs.writeFileSync(path.join(stage02Out, "check.md"), checkBody + "\n");
	console.log("\nStage 02 complete -> check.md = pass");
}

main().catch((err) => {
	console.error("Stage 02 failed:", err);
	process.exit(1);
});
