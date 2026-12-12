import type { Tone } from "@/components/picked/primitives";
import type { PickedAIResult, PickedCompetitorRow } from "@/lib/picked/types";

export type EngineId = PickedAIResult["engine"];

export const ENGINES: Array<{ id: EngineId; label: string }> = [
	{ id: "chatgpt", label: "ChatGPT" },
	{ id: "gemini", label: "Gemini" },
	{ id: "perplexity", label: "Perplexity" },
];

export function engineLabel(id: string): string {
	return ENGINES.find((e) => e.id === id)?.label ?? id;
}

/** Sort key so every list reads ChatGPT, Gemini, Perplexity. */
export function engineRank(id: string): number {
	const i = ENGINES.findIndex((e) => e.id === id);
	return i === -1 ? ENGINES.length : i;
}

/** One status per answer: recommended (with rank), mentioned only, or not mentioned. */
export function verdictOf(result: Pick<PickedAIResult, "recommended" | "position" | "businessMentioned">): {
	tone: Tone;
	label: string;
} {
	if (result.recommended) {
		return { tone: "good", label: result.position ? `Recommended #${result.position}` : "Recommended" };
	}
	if (result.businessMentioned) return { tone: "warn", label: "Mentioned" };
	return { tone: "bad", label: "Not mentioned" };
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
	if (names.length <= 1) return names[0] ?? "";
	return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function normalize(text: string): string {
	return text.trim().toLowerCase().replace(/[?.!]+$/, "");
}

/** The engine's own searches, minus any that only repeat the question. */
export function newSearches(searches: string[] | undefined, question: string): string[] {
	return (searches ?? []).filter((q) => normalize(q) !== normalize(question));
}

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when a place or answer name refers to the business itself, e.g. "SMASH - Gulberg". */
export function isBusiness(name: string, businessName: string): boolean {
	if (!businessName.trim()) return false;
	return new RegExp(`(^|\\W)${escapeRegExp(businessName.trim())}(\\W|$)`, "i").test(name);
}

/** True when the customer's question itself names the business (a mention is easier to get). */
export function questionNamesBusiness(questionText: string, businessName: string): boolean {
	return isBusiness(questionText, businessName);
}

/** Question label: its category, flagged when it is a comparison that already names the business. */
export function questionLabel(category: string, questionText: string, businessName: string): string {
	const t = category.trim();
	const base = t ? t[0]!.toUpperCase() + t.slice(1) : t;
	return t.toLowerCase() === "comparison" && questionNamesBusiness(questionText, businessName)
		? `${base}, names you`
		: base;
}

/**
 * The rival AI recommended most, counted the same way as the Overview: the pipeline's
 * `recommendedCount` for the top competitor. Without it, count the answers that recommend each name.
 */
export function topRival(
	results: PickedAIResult[],
	businessName: string,
	topCompetitor?: PickedCompetitorRow | null,
): { name: string; count: number } | null {
	if (topCompetitor?.name && topCompetitor.recommendedCount > 0) {
		return { name: topCompetitor.name, count: topCompetitor.recommendedCount };
	}
	const counts = new Map<string, { name: string; count: number }>();
	for (const r of results) {
		const seen = new Set<string>();
		for (const raw of r.competitors) {
			const name = raw.trim();
			const key = name.toLowerCase();
			if (!name || seen.has(key) || isBusiness(name, businessName)) continue;
			seen.add(key);
			const entry = counts.get(key) ?? { name, count: 0 };
			entry.count += 1;
			counts.set(key, entry);
		}
	}
	let best: { name: string; count: number } | null = null;
	for (const entry of counts.values()) {
		if (!best || entry.count > best.count) best = entry;
	}
	return best;
}

/** The page's one-sentence finding, computed from the answers. */
export function discoveryFinding(
	results: PickedAIResult[],
	businessName: string,
	topCompetitor?: PickedCompetitorRow | null,
): string {
	const total = results.length;
	const answers = (n: number) => `${n} ${n === 1 ? "answer" : "answers"}`;
	const recommended = results.filter((r) => r.recommended);
	const rival = topRival(results, businessName, topCompetitor);
	const rivalClause = rival ? `; ${rival.name} was recommended in ${rival.count}.` : ".";

	if (recommended.length === 0) {
		const mentioned = results.filter((r) => r.businessMentioned).length;
		return mentioned > 0
			? `No AI recommended ${businessName} in ${answers(total)} (it was only mentioned in ${mentioned})${rivalClause}`
			: `No AI recommended or mentioned ${businessName} in ${answers(total)}${rivalClause}`;
	}
	const engines = ENGINES.filter((e) => recommended.some((r) => r.engine === e.id)).map((e) => e.label);
	return `${joinNames(engines)} recommended ${businessName} in ${recommended.length} of ${answers(total)}${rivalClause}`;
}

export function formatDay(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
