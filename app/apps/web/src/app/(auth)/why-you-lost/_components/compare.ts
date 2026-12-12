/**
 * Pure helpers for the "you vs rival" comparison on the sites AI cites.
 * Every sentence here is computed from the Olostep listing scrapes, never hardcoded.
 */
import type { Tone } from "@/components/picked/primitives";
import type { PickedAIResult, PickedListingSide, PickedPlatformComparison, PickedQuery } from "@/lib/picked/types";

export type Lead = "business" | "competitor" | null;
type Metric = "reviews" | "rating" | "prices";
type ReviewsSource = PickedListingSide["reviewsSource"];

export function fmtInt(n: number): string {
	return Math.round(n).toLocaleString("en-US");
}

/** "12 Dec 2026", formatted in UTC so server and browser agree. */
export function fmtDay(iso: string | undefined | null): string | null {
	if (!iso) return null;
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return null;
	return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function fmtChars(n: number): string {
	return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

/** Review count as the page shows it: 3000 with "3000+" on the page becomes "3,000+". */
export function reviewCount(side: PickedListingSide): string | null {
	if (side.reviews == null) return side.reviewsText?.trim() || null;
	const plus = side.reviewsText?.trim().endsWith("+") ? "+" : "";
	return `${fmtInt(side.reviews)}${plus}`;
}

export function fmtRating(r: number | null): string | null {
	return r == null ? null : r.toFixed(1);
}

export function fmtPriceRange(range: [number, number] | null): string | null {
	if (!range) return null;
	const [lo, hi] = range;
	return lo === hi ? `Rs ${fmtInt(lo)}` : `Rs ${fmtInt(lo)} to Rs ${fmtInt(hi)}`;
}

function sourceOf(c: PickedPlatformComparison): ReviewsSource {
	return c.business.reviewsSource ?? c.competitor.reviewsSource ?? null;
}

/** Plural noun for the review count: "Google reviews", "ratings" or "reviews". */
export function reviewsNoun(source: ReviewsSource): string {
	if (source === "Google") return "Google reviews";
	if (source === "platform") return "ratings";
	return "reviews";
}

/** Honest row label: whose count it is and where it was shown. */
export function reviewsLabel(c: PickedPlatformComparison): string {
	const source = sourceOf(c);
	if (source === "Google") return `Google reviews quoted on ${c.domain}`;
	if (source === "platform") return `${c.domain} ratings`;
	if (source === "page") return `Reviews shown on ${c.domain}`;
	return "Reviews";
}

function leadOf(a: number | null | undefined, b: number | null | undefined): Lead {
	if (a == null || b == null || a === b) return null;
	return a > b ? "business" : "competitor";
}

function bothRead(c: PickedPlatformComparison): boolean {
	return !c.business.error && !c.competitor.error;
}

/** Reviews are only compared when both counts come from the same source. */
function reviewsComparable(c: PickedPlatformComparison): boolean {
	return (c.business.reviewsSource ?? null) === (c.competitor.reviewsSource ?? null);
}

export function leadsFor(c: PickedPlatformComparison): Record<Metric, Lead> {
	if (!bothRead(c)) return { reviews: null, rating: null, prices: null };
	return {
		reviews: reviewsComparable(c) ? leadOf(c.business.reviews, c.competitor.reviews) : null,
		rating: leadOf(c.business.rating, c.competitor.rating),
		prices: leadOf(c.business.pricesVisible, c.competitor.pricesVisible),
	};
}

function reviewsRatio(c: PickedPlatformComparison): number | null {
	const a = c.business.reviews;
	const b = c.competitor.reviews;
	if (!a || !b || a <= 0 || b <= 0) return null;
	return Math.max(a, b) / Math.min(a, b);
}

function fmtRatio(r: number): string {
	return r >= 1.95 ? `${Math.round(r)}x` : `${(Math.round(r * 10) / 10).toFixed(1)}x`;
}

function joinAnd(parts: string[]): string {
	if (parts.length <= 1) return parts[0] ?? "";
	return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

function sideOf(c: PickedPlatformComparison, lead: Exclude<Lead, null>): PickedListingSide {
	return lead === "business" ? c.business : c.competitor;
}

function other(lead: Exclude<Lead, null>): Exclude<Lead, null> {
	return lead === "business" ? "competitor" : "business";
}

function metricValues(c: PickedPlatformComparison, m: Metric, lead: Exclude<Lead, null>): [string, string] {
	const a = sideOf(c, lead);
	const b = sideOf(c, other(lead));
	if (m === "rating") return [fmtRating(a.rating) ?? "", fmtRating(b.rating) ?? ""];
	if (m === "prices") return [fmtInt(a.pricesVisible), fmtInt(b.pricesVisible)];
	return [reviewCount(a) ?? "", reviewCount(b) ?? ""];
}

export type PlatformVerdict = { text: string; tone: Tone; label: string };

/** One plain sentence that says who leads on this site and by how much. */
export function platformVerdict(c: PickedPlatformComparison, businessName: string): PlatformVerdict {
	const names: Record<Exclude<Lead, null>, string> = {
		business: c.business.name || businessName,
		competitor: c.competitor.name || "the rival",
	};
	if (!bothRead(c)) {
		const missing = [c.business.error ? names.business : null, c.competitor.error ? names.competitor : null]
			.filter(Boolean)
			.join(" and ");
		return {
			text: `Olostep could not read ${missing}'s listing on ${c.domain}, so there is no verdict here yet.`,
			tone: "neutral",
			label: "Incomplete",
		};
	}

	const leads = leadsFor(c);
	const ratio = reviewsRatio(c);
	const noun = reviewsNoun(sourceOf(c));
	const order: Metric[] = [];
	if (leads.reviews && ratio != null && ratio >= 1.1) order.push("reviews");
	if (leads.rating) order.push("rating");
	if (leads.reviews && !order.includes("reviews")) order.push("reviews");
	if (leads.prices) order.push("prices");

	const primary = order[0];
	if (!primary) {
		return { text: `${names.business} and ${names.competitor} look level on ${c.domain}.`, tone: "neutral", label: "Level" };
	}
	const leader = leads[primary] as Exclude<Lead, null>;

	const withPhrase = (m: Metric): string => {
		const [a, b] = metricValues(c, m, leader);
		if (m === "reviews") return ratio != null && ratio >= 1.5 ? `${fmtRatio(ratio)} the ${noun}` : `more ${noun} (${a} vs ${b})`;
		if (m === "rating") return `a higher rating (${a} vs ${b})`;
		return `more menu items with prices (${a} vs ${b})`;
	};
	const butPhrase = (m: Metric): string => {
		const [a, b] = metricValues(c, m, other(leader));
		if (m === "reviews") return `has more ${noun} (${a} vs ${b})`;
		if (m === "rating") return `is rated higher (${a} vs ${b})`;
		return `shows more menu items with prices (${a} vs ${b})`;
	};

	const same = order.filter((m) => leads[m] === leader);
	const against = order.filter((m) => leads[m] !== leader);
	let text = `${names[leader]} leads on ${c.domain} with ${joinAnd(same.map(withPhrase))}`;
	if (against.length > 0) text += `, but ${names[other(leader)]} ${joinAnd(against.map(butPhrase))}`;
	text += ".";

	const tone: Tone = against.length > 0 ? "warn" : leader === "business" ? "good" : "bad";
	const label = against.length > 0 ? "Mixed" : leader === "business" ? "You lead" : `${names.competitor} leads`;
	return { text, tone, label };
}

/**
 * How much AI leaned on a site. Counts distinct answers ("A source in 8 of 13 AI answers"),
 * not links: one answer can link the same site many times. Falls back to the link count.
 */
export function sourceReach(
	answers: number | undefined,
	links: number | undefined,
	totalAnswers: number,
): { text: string; cited: boolean } {
	if (answers != null && answers > 0) {
		const of = totalAnswers >= answers ? ` of ${fmtInt(totalAnswers)}` : "";
		return { text: `A source in ${fmtInt(answers)}${of} AI answer${answers === 1 && !of ? "" : "s"}`, cited: true };
	}
	if (links && links > 0) {
		return { text: `Linked ${fmtInt(links)} time${links === 1 ? "" : "s"} in AI answers`, cited: true };
	}
	return { text: "Not used as a source by AI", cited: false };
}

/** The one-sentence finding for the top of the page. */
export function headlineFinding(
	comparisons: PickedPlatformComparison[],
	businessName: string,
	totalAnswers: number,
): string | null {
	const usable = comparisons.filter((c) => bothRead(c));
	if (usable.length === 0) return null;

	let best: { c: PickedPlatformComparison; ratio: number } | null = null;
	for (const c of usable) {
		if (!reviewsComparable(c)) continue;
		const a = c.business.reviews;
		const b = c.competitor.reviews;
		if (a == null || b == null || b <= a) continue;
		const ratio = a > 0 ? b / a : Number.POSITIVE_INFINITY;
		if (!best || ratio > best.ratio) best = { c, ratio };
	}

	if (best) {
		const { c } = best;
		const bizName = c.business.name || businessName;
		const reach = sourceReach(c.aiAnswers, c.aiCitations, totalAnswers);
		const cited = reach.cited ? `, ${reach.text.charAt(0).toLowerCase()}${reach.text.slice(1)},` : "";
		return `On ${c.domain}${cited} ${c.competitor.name} shows ${reviewCount(c.competitor)} ${reviewsNoun(sourceOf(c))}; ${bizName} shows ${reviewCount(c.business) ?? "none"}.`;
	}

	const rival = usable[0]?.competitor.name ?? "your top rival";
	const businessLeadsAll = usable.every((c) => leadsFor(c).reviews === "business");
	if (businessLeadsAll) {
		return `${businessName} has more reviews than ${rival} on every listing AI cites most (${usable.map((c) => c.domain).join(", ")}). The reasons AI still picks rivals are below.`;
	}
	return null;
}

/** The rival named most often across the comparisons. */
export function mainRival(comparisons: PickedPlatformComparison[]): string | null {
	const counts = new Map<string, number>();
	for (const c of comparisons) {
		if (c.competitor.name) counts.set(c.competitor.name, (counts.get(c.competitor.name) ?? 0) + 1);
	}
	let top: string | null = null;
	let n = 0;
	for (const [name, k] of counts) {
		if (k > n) {
			top = name;
			n = k;
		}
	}
	return top;
}

/* ------------------------------------------------------------------ */
/* Questions: how each customer question went for the business.        */
/* ------------------------------------------------------------------ */

const ENGINE_NAME: Record<PickedAIResult["engine"], string> = {
	chatgpt: "ChatGPT",
	gemini: "Gemini",
	perplexity: "Perplexity",
};

export type QuestionOutcome = {
	queryId: string;
	text: string;
	category?: string;
	/** The question itself names the business (e.g. a head-to-head comparison). */
	namesYou: boolean;
	/** AI answers collected for this question. */
	answers: number;
	/** Answers that recommended the business. */
	recommended: number;
	/** Answers that named the business without recommending it. */
	mentionedOnly: number;
	/** Best rank the business got in a recommending answer. */
	bestPosition: number | null;
	engines: string[];
	/** Rivals the answers named, most-named first. */
	rivals: string[];
};

function sameName(a: string, b: string): boolean {
	const n = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
	return n(a) === n(b) || n(a).startsWith(`${n(b)} `);
}

/** One row per question that has answers, in the order the questions were asked. */
export function questionOutcomes(
	results: PickedAIResult[],
	queries: PickedQuery[],
	businessName: string,
): QuestionOutcome[] {
	const order = new Map(queries.map((q, i) => [q.id, i]));
	const groups = new Map<string, PickedAIResult[]>();
	for (const r of results) {
		const list = groups.get(r.queryId) ?? [];
		list.push(r);
		groups.set(r.queryId, list);
	}
	const out: QuestionOutcome[] = [];
	for (const [queryId, list] of groups) {
		const counts = new Map<string, number>();
		for (const r of list) {
			for (const name of new Set(r.competitors ?? [])) {
				if (!name || sameName(name, businessName)) continue;
				counts.set(name, (counts.get(name) ?? 0) + 1);
			}
		}
		const rivals = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
		const recs = list.filter((r) => r.recommended);
		const positions = recs.map((r) => r.position).filter((p): p is number => p != null);
		const query = queries.find((q) => q.id === queryId);
		const text = query?.text ?? list[0]?.queryText ?? "";
		out.push({
			queryId,
			text,
			category: query?.category ?? list[0]?.queryCategory,
			namesYou: namesBusiness(text, businessName),
			answers: list.length,
			recommended: recs.length,
			mentionedOnly: list.filter((r) => !r.recommended && r.businessMentioned).length,
			bestPosition: positions.length > 0 ? Math.min(...positions) : null,
			engines: [...new Set(list.map((r) => ENGINE_NAME[r.engine] ?? r.engine))],
			rivals,
		});
	}
	return out.sort((a, b) => (order.get(a.queryId) ?? 99) - (order.get(b.queryId) ?? 99));
}

function namesBusiness(text: string, businessName: string): boolean {
	const name = businessName.trim();
	if (!name) return false;
	const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
}

/** Tag for questions that name the business, same wording as AI discovery. */
export function questionTag(o: QuestionOutcome): string | null {
	if (!o.namesYou) return null;
	return o.category?.toLowerCase() === "comparison" ? "Comparison, names you" : "Names you";
}

/** Questions where some answers recommended the business and some did not: lowest share first. */
export function partialQuestions(outcomes: QuestionOutcome[]): QuestionOutcome[] {
	return outcomes
		.filter((o) => o.recommended > 0 && o.recommended < o.answers)
		.sort((a, b) => a.recommended / a.answers - b.recommended / b.answers);
}

/** Questions where no answer recommended the business: most answers lost first, then most rivals picked. */
export function lostQuestions(outcomes: QuestionOutcome[]): QuestionOutcome[] {
	return outcomes
		.filter((o) => o.answers > 0 && o.recommended === 0)
		.sort((a, b) => b.answers - a.answers || b.rivals.length - a.rivals.length);
}

/**
 * The outcome as a short verdict ("Not recommended in any of the 3 answers") plus quiet detail
 * ("Answers from ChatGPT, Gemini and Perplexity. Named in 1 without a recommendation.").
 */
export function outcomeLine(o: QuestionOutcome): { head: string; tail: string } {
	const parts: string[] = [];
	if (o.engines.length > 0) parts.push(`Answers from ${joinAnd(o.engines)}.`);
	if (o.recommended === 0) {
		const scope = o.answers === 1 ? "the only answer" : o.answers === 2 ? "either answer" : `any of the ${o.answers} answers`;
		if (o.mentionedOnly > 0) parts.push(`Named in ${o.mentionedOnly} without a recommendation.`);
		return { head: `Not recommended in ${scope}.`, tail: parts.join(" ") };
	}
	if (o.bestPosition != null) parts.push(`Best rank #${o.bestPosition}.`);
	return { head: `Recommended in ${o.recommended} of ${o.answers} answers.`, tail: parts.join(" ") };
}
