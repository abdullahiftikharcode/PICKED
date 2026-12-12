import { env } from "../env.js";

/**
 * Gemini models to try after ANALYSIS_OPENAI_MODEL, fastest first. Free-tier
 * quotas are per model, so when one model's quota is spent the next still
 * answers. Pro models are left out: their free-tier quota is zero.
 */
const DEFAULT_GEMINI_FALLBACKS = [
	"gemini-3.5-flash-lite",
	"gemini-3.1-flash-lite",
	"gemini-3-flash-preview",
	"gemini-flash-lite-latest",
	"gemini-3.1-flash-lite-preview",
	"gemini-3.7-flash",
	"gemini-3.8-flash",
	"gemini-flash-latest",
];

/** Status codes that mean "this model can't answer now; another one might". */
const MODEL_UNAVAILABLE_STATUS = new Set([404, 429, 503]);

/** Models that failed with one of those statuses during this process. */
const unavailableModels = new Set<string>();

/**
 * `primary` followed by its fallbacks. `configuredFallbacks` (comma-separated)
 * overrides the defaults; a Gemini primary gets the built-in Gemini list.
 */
export function buildModelChain(primary: string, configuredFallbacks?: string): string[] {
	const configured = configuredFallbacks
		?.split(",")
		.map((m) => m.trim())
		.filter(Boolean);
	const fallbacks = configured?.length
		? configured
		: primary.startsWith("gemini-")
			? DEFAULT_GEMINI_FALLBACKS
			: [];
	return [...new Set([primary, ...fallbacks])];
}

/** ANALYSIS_OPENAI_MODEL followed by ANALYSIS_OPENAI_FALLBACK_MODELS or the Gemini defaults. */
export function analysisModelChain(): string[] {
	return buildModelChain(env.ANALYSIS_OPENAI_MODEL, env.ANALYSIS_OPENAI_FALLBACK_MODELS);
}

export function isModelUnavailableStatus(status: unknown): boolean {
	return typeof status === "number" && MODEL_UNAVAILABLE_STATUS.has(status);
}

/**
 * Run `call` with the first model that can answer. A model that returns 404,
 * 429 or 503 is skipped for the rest of this process, so later calls go straight
 * to a model that works. Any other error is thrown at once.
 */
export async function withModelFallback<T>(call: (model: string) => Promise<T>): Promise<T> {
	const chain = analysisModelChain();
	const usable = chain.filter((m) => !unavailableModels.has(m));
	let lastError: unknown;
	for (const model of usable.length > 0 ? usable : chain) {
		try {
			return await call(model);
		} catch (err) {
			const status = (err as { status?: unknown }).status;
			if (!isModelUnavailableStatus(status)) throw err;
			unavailableModels.add(model);
			console.warn(`[llm] ${model} unavailable (HTTP ${status}); trying the next model`);
			lastError = err;
		}
	}
	throw lastError;
}
