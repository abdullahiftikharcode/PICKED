/**
 * Gemini model fallback for the web routes (setup, ask).
 * Mirrors packages/services/src/llm/modelFallback.ts. The web routes cannot import
 * "@picked/services": its index loads the database client, which throws at import
 * time when DATABASE_URL is unset (local file mode does not need it).
 */
export const DEFAULT_GEMINI_FALLBACKS = [
	"gemini-3.5-flash-lite",
	"gemini-3.1-flash-lite",
	"gemini-3-flash-preview",
	"gemini-flash-lite-latest",
	"gemini-3.1-flash-lite-preview",
	"gemini-3.7-flash",
	"gemini-3.8-flash",
	"gemini-flash-latest",
];

/** Primary model first, then the configured (or default Gemini) fallbacks, without repeats. */
export function modelChain(): string[] {
	const primary = process.env.ANALYSIS_OPENAI_MODEL?.trim() || "gemini-3.5-flash-lite";
	const configured = (process.env.ANALYSIS_OPENAI_FALLBACK_MODELS ?? "")
		.split(",")
		.map((m) => m.trim())
		.filter(Boolean);
	const fallbacks = configured.length
		? configured
		: primary.startsWith("gemini-")
			? DEFAULT_GEMINI_FALLBACKS
			: [];
	return [...new Set([primary, ...fallbacks])];
}

/** 404 retired model, 429 quota, 503 overloaded: try the next model. */
export function isModelUnavailableStatus(status: unknown): boolean {
	return status === 404 || status === 429 || status === 503;
}
