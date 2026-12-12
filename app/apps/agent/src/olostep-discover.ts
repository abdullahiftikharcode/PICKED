/**
 * Stage 02 via Olostep AI-engine parsers.
 *
 * Asks ChatGPT, Perplexity and Gemini through Olostep's GEO parsers
 * (https://docs.olostep.com/examples/geo) instead of driving local browsers,
 * and returns each engine's answer text plus the sources it cited.
 *
 * Each query is first tried as one synchronous /v1/scrapes call with the
 * engine's parser. Anything that fails falls back to one /v1/batches job per
 * engine, which is Olostep's documented path for these parsers. Items a batch
 * could not complete are not charged, so they are resubmitted in a fresh batch.
 */
import type { Source } from "@picked/types";

export type OlostepEngine = "chatgpt" | "perplexity" | "gemini";
export type OlostepMode = "auto" | "scrape" | "batch";

export const OLOSTEP_ENGINES: Record<
	OlostepEngine,
	{
		parser: string;
		credits: number;
		url: (query: string) => string;
		/** Try a synchronous /v1/scrapes call first. Perplexity's always hit
		 *  Olostep's 504 poll timeout in testing, so it goes straight to a batch. */
		syncScrape: boolean;
	}
> = {
	chatgpt: {
		parser: "@olostep/chatgpt-results",
		credits: 5,
		url: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
		syncScrape: true,
	},
	perplexity: {
		parser: "@olostep/perplexity-results",
		credits: 3,
		url: (q) => `https://www.perplexity.ai/?q=${encodeURIComponent(q)}`,
		syncScrape: false,
	},
	gemini: {
		parser: "@olostep/gemini-results",
		credits: 3,
		url: (q) => `https://gemini.google.com/?q=${encodeURIComponent(q)}`,
		syncScrape: true,
	},
};

export function isOlostepEngine(value: string): value is OlostepEngine {
	return value in OLOSTEP_ENGINES;
}

export type OlostepJob = {
	engine: OlostepEngine;
	queryId: string;
	queryText: string;
};

export type OlostepAnswer = OlostepJob & {
	parser: string;
	requestUrl: string;
	/** ISO country Olostep asked from. */
	country: string;
	via: "scrape" | "batch";
	olostepId: string | null;
	response: string;
	sources: Source[];
	places: string[];
	searchTrace: string[];
	payload: Record<string, unknown>;
	collectedAt: string;
};

export type OlostepFailure = OlostepJob & {
	error: string;
	/** True when Olostep listed the item as failed (not charged), so a retry is free. */
	retryable?: boolean;
};

type Logger = (line: string) => void;

const API_BASE = "https://api.olostep.com/v1";
const SCRAPE_TIMEOUT_MS = 150_000;
const BATCH_POLL_MS = 10_000;
const DEFAULT_BATCH_TIMEOUT_MS = 30 * 60_000;

// Sources that are map attributions or engine chrome, not evidence.
const IGNORED_SOURCE_DOMAINS = new Set([
	"mapbox.com",
	"apps.mapbox.com",
	"openstreetmap.org",
	"www.openstreetmap.org",
]);

function apiKey(): string {
	const key = process.env.OLOSTEP_API_KEY?.trim();
	if (!key) {
		throw new Error(
			"Missing OLOSTEP_API_KEY. Add it to the PICKED .env to run AI discovery through Olostep.",
		);
	}
	return key;
}

async function olostepFetch(
	path: string,
	init: { method?: "GET" | "POST"; body?: unknown },
	timeoutMs: number,
): Promise<any> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	const method = init.method ?? "GET";
	try {
		const res = await fetch(`${API_BASE}${path}`, {
			method,
			signal: controller.signal,
			headers: {
				Authorization: `Bearer ${apiKey()}`,
				"Content-Type": "application/json",
			},
			body: init.body === undefined ? undefined : JSON.stringify(init.body),
		});
		const text = await res.text();
		if (!res.ok) {
			throw new Error(
				`Olostep ${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 300)}`,
			);
		}
		return text ? JSON.parse(text) : {};
	} catch (err) {
		if (err instanceof Error && err.name === "AbortError") {
			throw new Error(`Olostep ${method} ${path} timed out after ${timeoutMs}ms`);
		}
		throw err;
	} finally {
		clearTimeout(timer);
	}
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function asText(value: unknown): string | null {
	if (typeof value === "string" && value.trim()) return value.trim();
	return null;
}

function toDomain(url: string): string | null {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return null;
	}
}

function parseParserJson(jsonContent: unknown): Record<string, unknown> | null {
	if (jsonContent && typeof jsonContent === "object") {
		return jsonContent as Record<string, unknown>;
	}
	if (typeof jsonContent === "string" && jsonContent.trim()) {
		try {
			const parsed = JSON.parse(jsonContent);
			return parsed && typeof parsed === "object" ? parsed : null;
		} catch {
			return null;
		}
	}
	return null;
}

/** Merge every citation-like list the parsers return into PICKED's Source shape. */
export function normalizeSources(payload: Record<string, unknown>): Source[] {
	const candidates = [
		...asArray(payload.inline_references),
		...asArray(payload.sources),
		...asArray(payload.links_attached),
	];
	const seen = new Set<string>();
	const out: Source[] = [];
	for (const item of candidates) {
		const obj =
			typeof item === "string"
				? { url: item }
				: item && typeof item === "object"
					? (item as Record<string, unknown>)
					: null;
		if (!obj) continue;
		const url = asText(obj.url) ?? asText(obj.link) ?? asText(obj.href);
		if (!url || !/^https?:\/\//i.test(url)) continue;
		const domain = toDomain(url);
		if (domain && IGNORED_SOURCE_DOMAINS.has(domain)) continue;
		if (seen.has(url)) continue;
		seen.add(url);
		out.push({
			url,
			domain,
			title:
				asText(obj.title) ?? asText(obj.label) ?? asText(obj.text) ?? domain ?? url,
			cited_text:
				asText(obj.snippet) ?? asText(obj.description) ?? asText(obj.text) ?? "",
		});
	}
	return out;
}

/** Local business cards (ChatGPT `locations`, Perplexity `places`). */
function extractPlaces(payload: Record<string, unknown>): string[] {
	const names = new Set<string>();
	for (const item of [...asArray(payload.locations), ...asArray(payload.places)]) {
		if (typeof item === "string" && item.trim()) {
			names.add(item.trim());
			continue;
		}
		if (item && typeof item === "object") {
			const obj = item as Record<string, unknown>;
			const name = asText(obj.name) ?? asText(obj.title);
			if (name) names.add(name);
		}
	}
	return Array.from(names);
}

/** What the engine itself searched the web for (ChatGPT / Perplexity expose this). */
function extractSearchTrace(payload: Record<string, unknown>): string[] {
	const calls = payload.network_search_calls as Record<string, unknown> | undefined;
	const raw = [
		...asArray(calls?.search_queries),
		...asArray(payload.search_model_queries),
	];
	const queries = new Set<string>();
	for (const item of raw) {
		const q =
			typeof item === "string"
				? asText(item)
				: item && typeof item === "object"
					? asText((item as Record<string, unknown>).query)
					: null;
		if (q) queries.add(q);
	}
	return Array.from(queries);
}

function buildAnswer(
	job: OlostepJob,
	payload: Record<string, unknown>,
	via: "scrape" | "batch",
	olostepId: string | null,
	country: string,
): OlostepAnswer {
	const response = asText(payload.answer_markdown);
	if (!response) {
		throw new Error(`${job.engine} parser returned no answer_markdown`);
	}
	return {
		...job,
		parser: OLOSTEP_ENGINES[job.engine].parser,
		requestUrl: OLOSTEP_ENGINES[job.engine].url(job.queryText),
		country,
		via,
		olostepId,
		response,
		sources: normalizeSources(payload),
		places: extractPlaces(payload),
		searchTrace: extractSearchTrace(payload),
		payload,
		collectedAt: new Date().toISOString(),
	};
}

async function viaScrape(job: OlostepJob, country: string): Promise<OlostepAnswer> {
	const cfg = OLOSTEP_ENGINES[job.engine];
	const res = await olostepFetch(
		"/scrapes",
		{
			method: "POST",
			body: {
				url_to_scrape: cfg.url(job.queryText),
				formats: ["json"],
				parser: { id: cfg.parser },
				country,
			},
		},
		SCRAPE_TIMEOUT_MS,
	);
	const payload = parseParserJson(res?.result?.json_content ?? res?.json_content);
	if (!payload) {
		throw new Error(`${job.engine} scrape returned no parser JSON`);
	}
	return buildAnswer(job, payload, "scrape", asText(res?.id), country);
}

async function viaBatch(
	engine: OlostepEngine,
	jobs: OlostepJob[],
	country: string,
	timeoutMs: number,
	log: Logger,
): Promise<{ answers: OlostepAnswer[]; failures: OlostepFailure[] }> {
	const cfg = OLOSTEP_ENGINES[engine];
	const created = await olostepFetch(
		"/batches",
		{
			method: "POST",
			body: {
				parser: { id: cfg.parser },
				country,
				items: jobs.map((j) => ({ custom_id: j.queryId, url: cfg.url(j.queryText) })),
			},
		},
		60_000,
	);
	const batchId = asText(created?.id);
	if (!batchId) throw new Error(`${engine} batch create returned no id`);
	log(`[olostep:${engine}] batch ${batchId} created for ${jobs.length} queries`);

	const deadline = Date.now() + timeoutMs;
	let status = asText(created?.status) ?? "in_progress";
	while (status !== "completed") {
		if (status === "failed") throw new Error(`${engine} batch ${batchId} failed`);
		if (Date.now() > deadline) {
			throw new Error(`${engine} batch ${batchId} not finished after ${timeoutMs}ms`);
		}
		await sleep(BATCH_POLL_MS);
		const info = await olostepFetch(`/batches/${batchId}`, {}, 60_000);
		const next = asText(info?.status) ?? status;
		if (next !== status) log(`[olostep:${engine}] batch ${batchId}: ${next}`);
		status = next;
	}

	const listed = await olostepFetch(`/batches/${batchId}/items`, {}, 60_000);
	const items = asArray(listed?.items) as Array<Record<string, unknown>>;
	const byId = new Map(jobs.map((j) => [j.queryId, j]));
	const answers: OlostepAnswer[] = [];
	const failures: OlostepFailure[] = [];
	const answered = new Set<string>();

	for (const item of items) {
		const job = byId.get(String(item.custom_id ?? ""));
		const retrieveId = asText(item.retrieve_id);
		if (!job) continue;
		try {
			if (!retrieveId) throw new Error("batch item has no retrieve_id");
			const content = await olostepFetch(
				`/retrieve?${new URLSearchParams({ retrieve_id: retrieveId, formats: "json" })}`,
				{},
				60_000,
			);
			const payload = parseParserJson(content?.json_content);
			if (!payload) throw new Error("retrieve returned no parser JSON");
			answers.push(buildAnswer(job, payload, "batch", batchId, country));
			answered.add(job.queryId);
		} catch (err) {
			failures.push({ ...job, error: err instanceof Error ? err.message : String(err) });
			answered.add(job.queryId);
		}
	}
	const missing = jobs.filter((job) => !answered.has(job.queryId));
	if (missing.length > 0) {
		// Items Olostep could not complete are only listed under status=failed (not charged).
		const failedList = await olostepFetch(
			`/batches/${batchId}/items?status=failed`,
			{},
			60_000,
		).catch(() => null);
		const failedIds = new Set(
			(asArray(failedList?.items) as Array<Record<string, unknown>>).map((i) =>
				String(i.custom_id ?? ""),
			),
		);
		for (const job of missing) {
			const retryable = failedIds.has(job.queryId);
			failures.push({
				...job,
				retryable,
				error: retryable
					? `${engine} parser could not complete this query in batch ${batchId} (not charged); retry later`
					: `missing from batch ${batchId} items`,
			});
		}
	}
	return { answers, failures };
}

export async function mapWithConcurrency<T, R>(
	items: T[],
	limit: number,
	fn: (item: T) => Promise<R>,
): Promise<R[]> {
	const results: R[] = new Array(items.length);
	let next = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await fn(items[index]!);
		}
	});
	await Promise.all(workers);
	return results;
}

/**
 * Fetch AI answers for every job. `auto` tries fast synchronous scrapes first and
 * sends whatever failed to per-engine batches.
 */
export async function fetchAnswersViaOlostep(
	jobs: OlostepJob[],
	options: {
		mode?: OlostepMode;
		country?: string;
		concurrency?: number;
		batchTimeoutMs?: number;
		/** Extra batch rounds for items Olostep failed without charging. */
		batchRetries?: number;
		log?: Logger;
	} = {},
): Promise<{ answers: OlostepAnswer[]; failures: OlostepFailure[] }> {
	const mode = options.mode ?? "auto";
	const country = options.country ?? "US";
	const log = options.log ?? ((line: string) => console.log(line));
	const answers: OlostepAnswer[] = [];
	let failures: OlostepFailure[] = [];

	let batchJobs = jobs;
	if (mode !== "batch") {
		const syncJobs = jobs.filter((j) => mode === "scrape" || OLOSTEP_ENGINES[j.engine].syncScrape);
		const directToBatch = jobs.filter((j) => !syncJobs.includes(j));
		const settled = await mapWithConcurrency(syncJobs, options.concurrency ?? 6, async (job) => {
			const started = Date.now();
			try {
				const answer = await viaScrape(job, country);
				log(
					`[olostep:${job.engine}] ${job.queryId} answered in ${((Date.now() - started) / 1000).toFixed(1)}s (${answer.sources.length} sources)`,
				);
				return { job, answer };
			} catch (err) {
				const error = err instanceof Error ? err.message : String(err);
				log(`[olostep:${job.engine}] ${job.queryId} scrape failed: ${error}`);
				return { job, error };
			}
		});
		batchJobs = [...directToBatch];
		for (const item of settled) {
			if ("answer" in item && item.answer) answers.push(item.answer);
			else batchJobs.push(item.job);
		}
		if (mode === "scrape") {
			failures = batchJobs.map((job) => ({ ...job, error: "synchronous scrape failed" }));
			batchJobs = [];
		}
	}

	const rounds = 1 + Math.max(0, options.batchRetries ?? 1);
	for (let round = 1; round <= rounds && batchJobs.length > 0; round++) {
		const result = await runBatchRound(batchJobs, country, options, log, round);
		answers.push(...result.answers);
		const retryable = result.failures.filter((f) => f.retryable);
		const final = result.failures.filter((f) => !f.retryable);
		failures.push(...final);
		if (round === rounds) {
			failures.push(...retryable);
		} else if (retryable.length > 0) {
			log(`[olostep] ${retryable.length} item(s) failed without charge; resubmitting (round ${round + 1}/${rounds})`);
		}
		batchJobs = round < rounds ? retryable.map(({ engine, queryId, queryText }) => ({ engine, queryId, queryText })) : [];
	}

	return { answers, failures };
}

async function runBatchRound(
	batchJobs: OlostepJob[],
	country: string,
	options: { batchTimeoutMs?: number },
	log: Logger,
	round: number,
): Promise<{ answers: OlostepAnswer[]; failures: OlostepFailure[] }> {
	const byEngine = new Map<OlostepEngine, OlostepJob[]>();
	for (const job of batchJobs) {
		byEngine.set(job.engine, [...(byEngine.get(job.engine) ?? []), job]);
	}
	log(
		`[olostep] sending ${batchJobs.length} queries to batches (${[...byEngine.keys()].join(", ")}, country ${country}${round > 1 ? `, round ${round}` : ""})`,
	);
	const results = await Promise.all(
		[...byEngine.entries()].map(async ([engine, engineJobs]) => {
			try {
				return await viaBatch(
					engine,
					engineJobs,
					country,
					options.batchTimeoutMs ?? DEFAULT_BATCH_TIMEOUT_MS,
					log,
				);
			} catch (err) {
				const error = err instanceof Error ? err.message : String(err);
				log(`[olostep:${engine}] batch failed: ${error}`);
				return {
					answers: [] as OlostepAnswer[],
					failures: engineJobs.map((job): OlostepFailure => ({ ...job, error })),
				};
			}
		}),
	);
	return {
		answers: results.flatMap((r) => r.answers),
		failures: results.flatMap((r) => r.failures),
	};
}

export function estimateCredits(jobs: OlostepJob[]): number {
	return jobs.reduce((sum, j) => sum + OLOSTEP_ENGINES[j.engine].credits, 0);
}
