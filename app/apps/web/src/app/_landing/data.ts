import type { PickedAIResult, PickedBundle } from "@/lib/picked/types";

/**
 * Everything the landing page shows, derived from the real SMASH run (demo-bundle.json).
 * Section components receive slices of this object; they never hard-code a number.
 */

export type Engine = "chatgpt" | "gemini" | "perplexity";
export type TileStatus = "recommended" | "mentioned" | "missing" | "none";

export interface LandingTile {
	engine: Engine;
	queryId: string;
	status: TileStatus;
	/** SMASH's place in the answer, when it was named. */
	rank: number | null;
	collector: "olostep" | "browser" | null;
}

export interface ReplayExample {
	engine: Engine;
	engineLabel: string;
	question: string;
	/** Opening sentence of the real answer, markdown stripped. */
	excerpt: string;
	/** Places the answer named, in order. SMASH is included when it was named. */
	names: string[];
	status: Exclude<TileStatus, "none">;
	rank: number | null;
}

export interface LandingData {
	business: {
		name: string;
		area: string;
		city: string;
		website: string;
		websiteHost: string;
	};
	checkedOn: string;
	engines: Array<{ id: Engine; label: string }>;
	questions: Array<{ id: string; n: number; text: string }>;
	tiles: LandingTile[];
	stats: {
		recommended: number;
		mentioned: number;
		total: number;
		recommendedPct: number;
		usualRank: string;
		questions: number;
		viaOlostep: number;
		viaBrowser: number;
	};
	rival: { name: string; recommended: number; usualRank: string };
	replay: ReplayExample[];
	/** Sites AI cited, by how many of the 18 answers cited them. */
	sources: Array<{ domain: string; answers: number; links: number }>;
	comparisons: Array<{
		domain: string;
		answers: number;
		metric: string;
		you: { name: string; value: number; display: string; detail: string };
		rival: { name: string; value: number; display: string; detail: string };
	}>;
	website: {
		productPages: number;
		crawlPagesRead: number;
		crawlChars: number;
		pricedPages: number;
	};
	journey: {
		headline: string;
		steps: number;
		seconds: number;
		completed: boolean;
	};
	actions: Array<{
		id: string;
		priority: "critical" | "high" | "medium";
		title: string;
		impact: string;
		noDeveloper: boolean;
	}>;
	files: Array<{ filename: string; title: string; description: string }>;
	menu: { items: number; source: string };
	olostep: {
		requests: number;
		byEndpoint: Record<string, number>;
		/** A few real request ids from the run, newest last. */
		sampleIds: Array<{ endpoint: string; id: string; target: string }>;
	};
	report: { en: string; ur: string };
	repoUrl: string;
}

const ENGINE_LABEL: Record<Engine, string> = {
	chatgpt: "ChatGPT",
	gemini: "Gemini",
	perplexity: "Perplexity",
};
const ENGINES: Engine[] = ["chatgpt", "gemini", "perplexity"];

function ordinal(n: number): string {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** 3.14 -> "About 3rd", 2.5 -> "About 2nd to 3rd". */
export function usualRank(avg: number | null): string {
	if (avg == null) return "Not ranked";
	const lo = Math.floor(avg);
	const frac = avg - lo;
	if (frac > 0.35 && frac < 0.65)
		return `About ${ordinal(lo)} to ${ordinal(lo + 1)}`;
	return `About ${ordinal(Math.round(avg))}`;
}

function tileStatus(r: PickedAIResult | undefined): TileStatus {
	if (!r) return "none";
	if (r.recommended) return "recommended";
	if (r.businessMentioned) return "mentioned";
	return "missing";
}

function excerptOf(raw: string): string {
	const plain = raw
		.replace(/<[^>]+>/g, " ")
		.replace(/[*_#>`|]/g, "")
		.replace(/\[(.*?)\]\(.*?\)/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
	// First full sentence; "Rs." and similar abbreviations do not end one.
	const end = /[.!?](?=\s+[A-Z(]|$)/g;
	let m: RegExpExecArray | null = end.exec(plain);
	while (m) {
		const before = plain.slice(Math.max(0, m.index - 3), m.index);
		if (m.index >= 40 && !/\b(Rs|St|Mr|Dr|No|vs)$/i.test(before)) break;
		m = end.exec(plain);
	}
	if (m && m.index <= 240) return plain.slice(0, m.index + 1).trim();
	const cut = plain.slice(0, 180);
	return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

function namesInOrder(r: PickedAIResult, businessName: string): string[] {
	const names = [...r.competitors];
	if (r.businessMentioned && r.position != null) {
		names.splice(
			Math.max(0, Math.min(names.length, r.position - 1)),
			0,
			businessName,
		);
	}
	return names;
}

/** 3000 with "3000+" on the page -> "3,000+". */
function plusCount(n: number, text: string | null): string {
	return `${n.toLocaleString("en-US")}${text?.trim().endsWith("+") ? "+" : ""}`;
}

function hostOf(url: string): string {
	try {
		return new URL(url).host.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function fmtDate(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	return d.toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Karachi",
	});
}

/** Mirrors services/send_whatsapp_alert.py build_alert_text so the preview matches what owners receive. */
function buildReport(b: PickedBundle, lang: "en" | "ur"): string {
	const name = b.business.name;
	const area = b.business.neighborhood ?? b.business.city;
	const engines = (b.overview.enginesTested ?? ENGINES).map(
		(e) => ENGINE_LABEL[e as Engine] ?? e,
	);
	const joiner = lang === "ur" ? " aur " : " and ";
	const engineText =
		engines.length > 1
			? `${engines.slice(0, -1).join(", ")}${joiner}${engines.at(-1)}`
			: engines.join("");
	const rec = b.overview.recommendedCount;
	const total = b.overview.totalQueries;
	const q = b.overview.questionsCount ?? b.queries.length;
	const rival = b.overview.topCompetitor;
	const sites = (b.olostep.aiCitedDomains ?? [])
		.slice()
		.sort((x, y) => (y.answers ?? 0) - (x.answers ?? 0))
		.slice(0, 3)
		.map((s) => s.domain)
		.join(", ");
	const fix = b.actions[0]?.title ?? "";
	if (lang === "ur") {
		return [
			`*PICKED AI report: ${name}* (${area})`,
			"",
			`Humne ${engineText} se wohi ${q} sawal pooche jo aap ke customers poochte hain.`,
			"",
			`• AI ne ${total} jawabon mein se ${rec} mein ${name} ko chuna.`,
			rival ? `• ${rival.name} ko ${rival.recommendedCount} mein chuna.` : "",
			sites ? `• AI ne sab se zyada yeh sites parhi: ${sites}` : "",
			fix ? `• Sab se pehle yeh karein: ${fix}` : "",
			"",
			'PICKED kholein aur "What to fix" mein tayyar files dekhein.',
		]
			.filter((l, i, a) => l !== "" || a[i - 1] !== "")
			.join("\n");
	}
	return [
		`*PICKED AI report: ${name}* (${area})`,
		"",
		`We asked ${engineText} the ${q} questions your customers ask.`,
		"",
		`• AI picked ${name} in ${rec} of ${total} answers.`,
		rival ? `• ${rival.name} was picked in ${rival.recommendedCount}.` : "",
		sites ? `• AI read these sites most: ${sites}` : "",
		fix ? `• Fix this first: ${fix}` : "",
		"",
		'Open PICKED and go to "What to fix" for the ready files.',
	]
		.filter((l, i, a) => l !== "" || a[i - 1] !== "")
		.join("\n");
}

export function buildLandingData(b: PickedBundle): LandingData {
	const name = b.business.name;
	const byKey = new Map(
		b.aiResults.map((r) => [`${r.engine}:${r.queryId}`, r]),
	);
	const questions = b.queries.map((q, i) => ({
		id: q.id,
		n: i + 1,
		text: q.text,
	}));

	const tiles: LandingTile[] = [];
	for (const engine of ENGINES) {
		for (const q of questions) {
			const r = byKey.get(`${engine}:${q.id}`);
			tiles.push({
				engine,
				queryId: q.id,
				status: tileStatus(r),
				rank: r && (r.recommended || r.businessMentioned) ? r.position : null,
				collector: r?.collector ?? null,
			});
		}
	}

	const pick = (engine: Engine, queryId: string): ReplayExample | null => {
		const r = byKey.get(`${engine}:${queryId}`);
		if (!r) return null;
		const status = tileStatus(r);
		if (status === "none") return null;
		return {
			engine,
			engineLabel: ENGINE_LABEL[engine],
			question: r.queryText,
			excerpt: excerptOf(r.rawAnswer),
			names: namesInOrder(r, name),
			status,
			rank: status === "missing" ? null : r.position,
		};
	};
	// One answer SMASH lost, one it won, one where it was named but not picked.
	const replay = [
		pick("chatgpt", "q-01"),
		pick("gemini", "q-02"),
		pick("perplexity", "q-03"),
	].filter((x): x is ReplayExample => x !== null);

	const mentioned = b.aiResults.filter((r) => r.businessMentioned).length;
	const rivalRow = b.overview.topCompetitor;

	const sources = (b.olostep.aiCitedDomains ?? [])
		.slice()
		.sort((x, y) => (y.answers ?? 0) - (x.answers ?? 0))
		.slice(0, 4)
		.map((s) => ({
			domain: s.domain,
			answers: s.answers ?? 0,
			links: s.citations,
		}));

	const comparisons: LandingData["comparisons"] = [];
	for (const pc of b.olostep.platformComparisons ?? []) {
		const you = pc.business;
		const rival = pc.competitor;
		if (
			pc.domain === "mulk.pk" &&
			you.reviews != null &&
			rival.reviews != null
		) {
			comparisons.push({
				domain: pc.domain,
				answers: pc.aiAnswers ?? 0,
				metric: "Google reviews quoted on the page",
				you: {
					name: you.name,
					value: you.reviews,
					display: you.reviews.toLocaleString("en-US"),
					detail: `${you.rating ?? "–"} stars`,
				},
				rival: {
					name: rival.name,
					value: rival.reviews,
					display: rival.reviews.toLocaleString("en-US"),
					detail: `${rival.rating ?? "–"} stars`,
				},
			});
		}
		if (
			pc.domain === "foodpanda.pk" &&
			you.reviews != null &&
			rival.reviews != null
		) {
			comparisons.push({
				domain: pc.domain,
				answers: pc.aiAnswers ?? 0,
				metric: "Ratings on the delivery listing",
				you: {
					name: you.name,
					value: you.reviews,
					display: plusCount(you.reviews, you.reviewsText),
					detail: `${you.rating ?? "–"} stars, ${you.pricesVisible} priced items`,
				},
				rival: {
					name: rival.name,
					value: rival.reviews,
					display: plusCount(rival.reviews, rival.reviewsText),
					detail: `${rival.rating ?? "–"} stars, ${rival.pricesVisible} priced items`,
				},
			});
		}
	}
	// Show the review gap first: it is the one the owner can close.
	comparisons.sort(
		(a, b2) => Number(b2.domain === "mulk.pk") - Number(a.domain === "mulk.pk"),
	);

	const fk = b.fixKit;
	const journey = b.customerJourneys[0];
	const requests = b.olostep.requests ?? [];
	const byEndpoint: Record<string, number> = {};
	for (const r of requests)
		byEndpoint[r.endpoint] = (byEndpoint[r.endpoint] ?? 0) + 1;
	const sampleIds = ["maps", "searches", "answers", "scrapes"]
		.map((e) => requests.find((r) => r.endpoint === e))
		.filter((r): r is NonNullable<typeof r> => Boolean(r))
		.map((r) => ({ endpoint: r.endpoint, id: r.id, target: r.target }));

	return {
		business: {
			name,
			area: b.business.neighborhood ?? "",
			city: b.business.city,
			website: b.business.websiteUrl,
			websiteHost: hostOf(b.business.websiteUrl),
		},
		checkedOn: fmtDate(b.generatedAt),
		engines: ENGINES.map((id) => ({ id, label: ENGINE_LABEL[id] })),
		questions,
		tiles,
		stats: {
			recommended: b.overview.recommendedCount,
			mentioned,
			total: b.overview.totalQueries,
			recommendedPct: b.overview.aiVisibilityPct,
			usualRank: usualRank(b.overview.averagePosition),
			questions: questions.length,
			viaOlostep: b.aiResults.filter((r) => r.collector !== "browser").length,
			viaBrowser: b.aiResults.filter((r) => r.collector === "browser").length,
		},
		rival: {
			name: rivalRow?.name ?? "",
			recommended: rivalRow?.recommendedCount ?? 0,
			usualRank: usualRank(rivalRow?.avgPosition ?? null),
		},
		replay,
		sources,
		comparisons,
		website: {
			productPages: fk?.ownSite.productPages ?? 0,
			crawlPagesRead: fk?.ownSite.crawl?.pagesRead ?? 0,
			crawlChars: fk?.ownSite.crawl?.medianChars ?? 0,
			pricedPages: fk?.ownSite.crawl?.pagesWithPrices ?? 0,
		},
		journey: {
			headline: journey?.plain?.headline ?? journey?.headline ?? "",
			steps: journey?.stepCount ?? journey?.steps.length ?? 0,
			seconds: Math.round(journey?.durationSeconds ?? 0),
			completed: journey?.goalCompleted ?? false,
		},
		actions: b.actions.map((a) => ({
			id: a.id,
			priority: a.priority,
			title: a.title,
			impact: a.expectedImpact,
			noDeveloper: Boolean(a.noDeveloper),
		})),
		files: (fk?.files ?? []).map((f) => ({
			filename: f.filename,
			title: f.title,
			description: f.description,
		})),
		menu: {
			items: (fk?.menu ?? []).reduce(
				(n, s) => n + s.items.filter((i) => i.price != null).length,
				0,
			),
			source: fk?.source.domain ?? "",
		},
		olostep: { requests: requests.length, byEndpoint, sampleIds },
		report: { en: buildReport(b, "en"), ur: buildReport(b, "ur") },
		repoUrl: "https://github.com/abdullahiftikharcode/PICKED",
	};
}
