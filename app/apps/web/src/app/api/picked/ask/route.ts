import { isModelUnavailableStatus, modelChain } from "@/lib/picked/model-chain";
import { ensurePickedEnv, loadPickedBundle } from "@/lib/picked/load-bundle";
import { NextResponse } from "next/server";

/**
 * Ask ChatGPT one customer question live, through Olostep's ChatGPT parser,
 * and score whether the configured business was recommended.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 200;

const OLOSTEP_SCRAPES_URL = "https://api.olostep.com/v1/scrapes";
const CHATGPT_PARSER = "@olostep/chatgpt-results";
const SCRAPE_TIMEOUT_MS = 150_000;
const MAX_QUESTION_LENGTH = 300;
// Map attributions and engine chrome, not evidence.
const IGNORED_SOURCE_DOMAINS = new Set([
	"mapbox.com",
	"apps.mapbox.com",
	"openstreetmap.org",
	"www.openstreetmap.org",
]);

// One live question at a time: each costs Olostep credits and a model call.
let busy = false;

type Verdict = {
	mentioned: boolean;
	recommended: boolean;
	position: number | null;
	competitors: string[];
	verdict: string;
};

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function asText(value: unknown): string | null {
	return typeof value === "string" && value.trim() ? value.trim() : null;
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

/** Same merge as app/apps/agent/src/olostep-discover.ts normalizeSources. */
function extractSources(payload: Record<string, unknown>) {
	const seen = new Set<string>();
	const out: Array<{ url: string; title: string; domain: string | null }> = [];
	for (const item of [
		...asArray(payload.inline_references),
		...asArray(payload.sources),
		...asArray(payload.links_attached),
	]) {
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
			title: asText(obj.title) ?? asText(obj.label) ?? asText(obj.text) ?? domain ?? url,
		});
	}
	return out;
}

/** Local business cards ChatGPT showed (`locations`, or `places` on other parsers). */
function extractPlaces(payload: Record<string, unknown>): string[] {
	const names = new Set<string>();
	for (const item of [...asArray(payload.locations), ...asArray(payload.places)]) {
		if (typeof item === "string" && item.trim()) {
			names.add(item.trim());
		} else if (item && typeof item === "object") {
			const obj = item as Record<string, unknown>;
			const name = asText(obj.name) ?? asText(obj.title);
			if (name) names.add(name);
		}
	}
	return Array.from(names);
}

/** Web searches ChatGPT ran before answering. */
function extractSearches(payload: Record<string, unknown>): string[] {
	const calls = payload.network_search_calls as Record<string, unknown> | undefined;
	const queries = new Set<string>();
	for (const item of [
		...asArray(calls?.search_queries),
		...asArray(payload.search_model_queries),
	]) {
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

async function askChatGpt(question: string, country: string) {
	const key = process.env.OLOSTEP_API_KEY?.trim();
	if (!key) throw new Error("Add OLOSTEP_API_KEY to the .env file, then restart the dashboard.");

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), SCRAPE_TIMEOUT_MS);
	let res: Response;
	try {
		res = await fetch(OLOSTEP_SCRAPES_URL, {
			method: "POST",
			signal: controller.signal,
			headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
			body: JSON.stringify({
				url_to_scrape: `https://chatgpt.com/?q=${encodeURIComponent(question)}`,
				formats: ["json"],
				parser: { id: CHATGPT_PARSER },
				country,
			}),
		});
	} catch (err) {
		if (err instanceof Error && err.name === "AbortError") {
			throw new Error("ChatGPT took too long through Olostep; try again or use a shorter question.");
		}
		throw err;
	} finally {
		clearTimeout(timer);
	}

	const text = await res.text();
	if (!res.ok) {
		if (res.status === 504 || /poll_timeout|upstream_timeout/.test(text)) {
			throw new Error("ChatGPT took too long through Olostep; try again or use a shorter question.");
		}
		throw new Error(`Olostep could not ask ChatGPT (HTTP ${res.status}).`);
	}
	const body = text ? JSON.parse(text) : {};
	const payload = parseParserJson(body?.result?.json_content ?? body?.json_content);
	const answer = payload ? asText(payload.answer_markdown) : null;
	if (!payload || !answer) {
		throw new Error("Olostep returned no ChatGPT answer for this question; try again.");
	}
	return {
		olostepId: asText(body?.id),
		answer,
		sources: extractSources(payload),
		places: extractPlaces(payload),
		searches: extractSearches(payload),
	};
}

async function scoreAnswer(
	business: { name: string; websiteUrl: string },
	question: string,
	answer: string,
): Promise<Verdict> {
	const apiKey =
		process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
	if (!apiKey) throw new Error("Add OPENAI_API_KEY to the .env file, then restart the dashboard.");
	const baseUrl = (
		process.env.OPENAI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai"
	).replace(/\/$/, "");
	const domain = toDomain(business.websiteUrl) ?? business.websiteUrl;

	// Same model chain as answer scoring: a model out of quota (429), retired (404)
	// or overloaded (503) hands the request to the next one.
	let llmResp: Response | null = null;
	for (const model of modelChain()) {
		llmResp = await fetch(`${baseUrl}/chat/completions`, {
			method: "POST",
			headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
			body: JSON.stringify({
				model,
				temperature: 0,
				response_format: { type: "json_object" },
				messages: [
					{
						role: "system",
						content:
							"You check whether an AI assistant's answer recommends a specific business. Return strict valid JSON only.",
					},
					{
						role: "user",
						content: `Business: ${business.name} (${domain})
Customer question: ${question}

ChatGPT's answer:
"""
${answer.slice(0, 12000)}
"""

Return JSON:
{"mentioned": boolean (the business is named anywhere in the answer),
 "recommended": boolean (the answer suggests the customer go to this business),
 "position": number or null (1-based rank of the business among the places the answer recommends; null if not recommended),
 "competitors": string[] (other businesses the answer recommends, in the answer's order, at most 6),
 "verdict": string (one plain sentence for the business owner about how this answer treats them)}`,
					},
				],
			}),
		});
		if (!isModelUnavailableStatus(llmResp.status)) break;
	}
	if (!llmResp?.ok) {
		throw new Error(`Scoring the answer failed (HTTP ${llmResp?.status ?? "no response"}).`);
	}
	const data = (await llmResp.json()) as { choices?: Array<{ message?: { content?: string } }> };
	const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as Partial<Verdict>;
	const position =
		typeof parsed.position === "number" && parsed.position > 0 ? Math.round(parsed.position) : null;
	return {
		mentioned: Boolean(parsed.mentioned),
		recommended: Boolean(parsed.recommended),
		position: parsed.recommended ? position : null,
		competitors: Array.isArray(parsed.competitors)
			? parsed.competitors.filter((c): c is string => typeof c === "string").slice(0, 6)
			: [],
		verdict: typeof parsed.verdict === "string" ? parsed.verdict : "",
	};
}

export async function POST(request: Request) {
	ensurePickedEnv();
	const body = (await request.json().catch(() => ({}))) as { question?: unknown };
	const question = typeof body.question === "string" ? body.question.trim() : "";
	if (!question) {
		return NextResponse.json({ error: "Type a question to ask ChatGPT." }, { status: 400 });
	}
	if (question.length > MAX_QUESTION_LENGTH) {
		return NextResponse.json(
			{ error: `Keep the question under ${MAX_QUESTION_LENGTH} characters.` },
			{ status: 400 },
		);
	}
	if (busy) {
		return NextResponse.json(
			{ error: "Another live question is still running. Wait for it to finish." },
			{ status: 409 },
		);
	}

	const business = loadPickedBundle().business;
	if (!business?.name || business.id === "unconfigured") {
		return NextResponse.json(
			{ error: "Set up a business on Setup & Monitoring first." },
			{ status: 400 },
		);
	}
	// Same order as the pipeline (apps/agent/src/picked-discover.ts), so the live
	// answer comes from the country the stored answers were asked from.
	const countryCode =
		process.env.PICKED_OLOSTEP_COUNTRY?.trim() ||
		(business as { countryCode?: unknown }).countryCode;
	const country =
		typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode)
			? countryCode.toUpperCase()
			: "US";

	busy = true;
	try {
		const live = await askChatGpt(question, country);
		const verdict = await scoreAnswer(business, question, live.answer);
		return NextResponse.json({
			question,
			answeredAt: new Date().toISOString(),
			olostepId: live.olostepId,
			country,
			verdict,
			answer: live.answer,
			sources: live.sources.slice(0, 10),
			places: live.places,
			searches: live.searches,
		});
	} catch (err) {
		return NextResponse.json(
			{ error: err instanceof Error ? err.message : "Asking ChatGPT failed." },
			{ status: 502 },
		);
	} finally {
		busy = false;
	}
}
