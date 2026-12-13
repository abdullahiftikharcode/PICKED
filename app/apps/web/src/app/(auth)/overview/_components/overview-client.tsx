"use client";

import {
	AnswerStrip,
	EnginePanel,
	Page,
	PageIntro,
	Section,
	Chip,
	SourceLink,
	Stat,
	type Tone,
	Verdict,
} from "@/components/picked/primitives";
import { LiveScanBanner, RunScanButton } from "@/components/picked/scan-controls";
import { useWorkspaceMode, withWorkspaceBase } from "@/components/picked/workspace-mode";
import { EmptyResearchState } from "@/components/empty-research-state";
import type { PickedActionItem, PickedBundle, PickedPlatformComparison } from "@/lib/picked/types";
import { Button } from "@picked/ui";
import { cn } from "@picked/utils";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const ENGINE_LABEL: Record<string, string> = {
	chatgpt: "ChatGPT",
	gemini: "Gemini",
	perplexity: "Perplexity",
};

const PRICING_LABEL: Record<string, string> = {
	premium: "Premium",
	mid_range: "Mid-range",
	budget: "Budget",
	free: "Free",
};

const PRIORITY: Record<PickedActionItem["priority"], { tone: Tone; label: string }> = {
	critical: { tone: "bad", label: "Critical" },
	high: { tone: "warn", label: "High" },
	medium: { tone: "neutral", label: "Medium" },
};

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

const LINK = cn(
	"inline-flex min-h-9 items-center rounded-sm text-sm font-medium text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900 dark:text-gray-100 dark:decoration-gray-600 dark:hover:decoration-gray-200",
	FOCUS,
);

function capitalize(text: string): string {
	return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function listJoin(items: string[]): string {
	if (items.length <= 1) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function fmt(n: number): string {
	return n.toLocaleString("en-US");
}

/** 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 11 -> "11th". */
function ordinal(n: number): string {
	const mod100 = n % 100;
	if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
	return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/** "about 2nd to 3rd" for 2.5, "about 3rd" for 3.1. */
function rankRange(avg: number): string {
	const lo = Math.max(1, Math.floor(avg));
	const hi = Math.max(1, Math.ceil(avg));
	return lo === hi ? `about ${ordinal(lo)}` : `about ${ordinal(lo)} to ${ordinal(hi)}`;
}

function bare(domain: string): string {
	return domain.replace(/^www\./, "");
}

/** First `n` sentences. Splits only where a sentence end is followed by a capital, so "smashlahore.pk" and "#3.6" stay whole. */
function firstSentences(text: string, n: number): string {
	const parts = text.trim().split(/(?<=[.!?])\s+(?=[A-Z"“(])/);
	return parts.slice(0, n).join(" ");
}

/** "3,000+ ratings" / "1,306 Google reviews" from one side of a platform comparison. */
function reviewCount(side: PickedPlatformComparison["business"]): string | null {
	if (side.reviews == null) return side.reviewsText ?? null;
	const plus = side.reviewsText?.trim().endsWith("+") ? "+" : "";
	const noun = side.reviewsSource === "Google" ? "Google reviews" : side.reviewsSource === "platform" ? "ratings" : "reviews";
	return `${fmt(side.reviews)}${plus} ${noun}`;
}

/** "a source in 9 of 13 AI answers", or "linked 23 times by AI" when the answer count is missing. */
function sourceReach(answers: number | undefined, links: number, total: number): string {
	return answers != null ? `a source in ${answers} of ${total} AI answers` : `linked ${links} times by AI`;
}

interface PlaceFact {
	id: string;
	label: string;
	value: string;
	hint: string;
	tone: Tone;
}

type SortKey = "recommended" | "mentions";

interface LandscapeRow {
	name: string;
	isBrand: boolean;
	recommended: number;
	mentions: number;
}

export function OverviewClient({ bundle }: { bundle: PickedBundle }) {
	const { business, overview, competitors, aiResults, olostep, customerJourneys, actions } = bundle;

	const total = overview.totalQueries || aiResults.length;

	const brandStats = useMemo(
		() => ({
			recCount: aiResults.filter((r) => r.recommended).length,
			mentionedCount: aiResults.filter((r) => r.businessMentioned).length,
		}),
		[aiResults],
	);

	const landscape = useMemo<LandscapeRow[]>(
		() => [
			{
				name: business.name,
				isBrand: true,
				recommended: brandStats.recCount,
				mentions: brandStats.mentionedCount,
			},
			...competitors.slice(0, 6).map((c) => ({
				name: c.name,
				isBrand: false,
				recommended: c.recommendedCount,
				mentions: c.appearances,
			})),
		],
		[business.name, brandStats, competitors],
	);

	const perception = useMemo(() => {
		const coreClaims = new Set<string>();
		let bestKnownFor: string | null = null;
		let pricing = "not_mentioned";
		for (const r of aiResults) {
			const p = r.analysis?.perception;
			if (!p) continue;
			if (!bestKnownFor && p.bestKnownFor) bestKnownFor = p.bestKnownFor;
			if (pricing === "not_mentioned" && p.pricingPerception && p.pricingPerception !== "not_mentioned") {
				pricing = p.pricingPerception;
			}
			for (const c of p.coreClaims ?? []) coreClaims.add(c);
		}
		return {
			bestKnownFor,
			pricingPerception: pricing,
			coreClaims: Array.from(coreClaims),
		};
	}, [aiResults]);

	/** Where the answers come from: the everyday platforms AI reads. Each fact is dropped when its data is missing. */
	const placeFacts = useMemo<PlaceFact[]>(() => {
		const facts: PlaceFact[] = [];
		const comparisons = olostep.platformComparisons ?? [];

		const top = olostep.aiCitedDomains?.[0];
		if (top) {
			const domain = bare(top.domain);
			const listing = comparisons.find((c) => bare(c.domain) === domain)?.business;
			const count = listing ? reviewCount(listing) : null;
			const yours =
				listing && listing.rating != null
					? ` Your listing there: ${listing.rating}${count ? ` from ${count}` : ""}.`
					: listing && count
						? ` Your listing there: ${count}.`
						: "";
			facts.push({
				id: "top-site",
				label: domain,
				value: top.answers != null ? `${top.answers} of ${total}` : `${top.citations} links`,
				hint:
					top.answers != null
						? `AI answers used it as a source.${yours}`
						: `AI linked to it more than to any other site.${yours}`,
				tone: "neutral",
			});
		}

		const google = comparisons.find((c) => c.business.reviewsSource === "Google" && c.competitor.reviews != null);
		if (google && google.business.reviews != null && google.competitor.reviews != null) {
			const domain = bare(google.domain);
			const you = google.business.reviews;
			const them = google.competitor.reviews;
			facts.push({
				id: "google-reviews",
				label: `Google reviews quoted on ${domain}`,
				value: `${fmt(them)} vs ${fmt(you)}`,
				hint: `${google.competitor.name} vs you, on a site that is ${sourceReach(google.aiAnswers, google.aiCitations, total)}.`,
				tone: them > you ? "bad" : them < you ? "good" : "neutral",
			});
		}

		const withCards = aiResults.filter((r) => (r.places?.length ?? 0) > 0);
		if (withCards.length) {
			const name = business.name.toLowerCase();
			const shown = withCards.filter((r) => r.places?.some((p) => p.toLowerCase().includes(name))).length;
			const who = listJoin(Array.from(new Set(withCards.map((r) => ENGINE_LABEL[r.engine] ?? r.engine))));
			const ratio = shown / withCards.length;
			facts.push({
				id: "map-cards",
				label: `Map cards in ${who} answers`,
				value: `${shown} of ${withCards.length}`,
				hint: `${who} showed map cards in ${withCards.length} answer${withCards.length === 1 ? "" : "s"}; ${business.name} appeared in ${shown}.`,
				tone: ratio >= 0.6 ? "good" : ratio < 0.4 ? "bad" : "warn",
			});
		}
		return facts;
	}, [aiResults, business.name, olostep.aiCitedDomains, olostep.platformComparisons, total]);

	const engines = useMemo(() => {
		const ids = [...(overview.enginesTested ?? []), ...aiResults.map((r) => r.engine)];
		return Array.from(new Set(ids)).map((e) => ENGINE_LABEL[e] ?? e);
	}, [aiResults, overview.enginesTested]);

	const questionText = useMemo(
		() => Object.fromEntries(bundle.queries.map((q) => [q.id, q.text])),
		[bundle.queries],
	);
	const questionIds = useMemo(() => bundle.queries.map((q) => q.id), [bundle.queries]);

	const hasResearch = aiResults.length > 0 || olostep.evidence.length > 0 || customerJourneys.length > 0;
	const journey = customerJourneys[0];
	const topComp = overview.topCompetitor;
	const rec = overview.recommendedCount;
	const questions = overview.questionsCount ?? bundle.queries.length;
	const asked = questions * engines.length;
	const mentioned = aiResults.length ? brandStats.mentionedCount : Math.round((overview.mentionRatePct * total) / 100);

	const summary = useMemo(() => {
		if (!total) return null;
		const parts: string[] = [];
		if (topComp) {
			if (topComp.recommendedCount > rec) {
				parts.push(`${topComp.name} is recommended in ${topComp.recommendedCount} of ${total}.`);
			} else if (topComp.recommendedCount === rec) {
				parts.push(`${topComp.name} is recommended just as often.`);
			} else {
				parts.push(`That is more than any rival; ${topComp.name} is next with ${topComp.recommendedCount}.`);
			}
		}
		if (engines.length && questions) {
			parts.push(
				asked > total
					? `We asked ${listJoin(engines)} the same ${questions} customer questions; ${total} of the ${asked} answers came back.`
					: `We asked ${listJoin(engines)} the same ${questions} customer questions.`,
			);
		}
		return parts.join(" ");
	}, [rec, total, topComp, engines, questions, asked]);

	const recPct = overview.aiVisibilityPct;
	const recTone: Tone = recPct >= 60 ? "good" : recPct >= 30 ? "warn" : "bad";
	const avgPos = overview.averagePosition;
	const posTone: Tone = avgPos == null ? "neutral" : avgPos <= 2 ? "good" : avgPos <= 4 ? "warn" : "bad";

	const topAction = actions.find((a) => a.id === overview.topAction?.id) ?? overview.topAction ?? actions[0] ?? null;
	const nextActions = actions.filter((a) => a.id !== topAction?.id).slice(0, 2);

	const fixKit = bundle.fixKit ?? null;
	const fileCount = fixKit?.files.length ?? 0;

	const journeyLabel = journey
		? journey.goalCompleted
			? "Smooth"
			: `${journey.frictionPoints.length} blocker${journey.frictionPoints.length === 1 ? "" : "s"}`
		: "Not run";
	const journeyLine =
		journey?.headline ?? journey?.plain?.headline ?? journey?.plain?.friction?.[0] ?? journey?.frictionPoints?.[0];

	const { isDemo, basePath, sessionUser } = useWorkspaceMode();
	const linkTo = (href: string) => withWorkspaceBase(basePath, href);
	const needsCustomSetup =
		!isDemo &&
		Boolean(sessionUser?.businessName) &&
		sessionUser?.businessName?.trim().toLowerCase() !== business.name.trim().toLowerCase();

	const intro = (
		<PageIntro
			eyebrow={isDemo ? "SMASH live demo · AI discovery overview" : "Your workspace · AI discovery overview"}
			title={hasResearch && total ? `AI recommends ${business.name} in ${rec} of ${total} answers` : `Does AI pick ${business.name}?`}
			summary={
				hasResearch
					? summary
					: "No audit results yet. Add the questions your customers ask, then run an audit to see how often AI recommends you."
			}
			actions={
				<>
					{hasResearch ? (
						<Button
							asChild
							variant="outline"
							size="sm"
							className={cn("h-9 rounded-md shadow-none ring-1 ring-gray-200 ring-inset hover:shadow-none dark:ring-white/10", FOCUS)}
						>
							<Link href={linkTo("/ai-discovery")}>See every answer</Link>
						</Button>
					) : null}
					<Button asChild variant="outline" size="sm" className={cn("h-9 rounded-md shadow-none ring-1 ring-gray-200 ring-inset hover:shadow-none dark:ring-white/10", FOCUS)}>
						<Link href={hasResearch ? linkTo("/why-you-lost") : isDemo ? "/signup" : "/onboarding"}>
							{hasResearch ? "See why you lost" : isDemo ? "Audit your business" : "Set up an audit"}
						</Link>
					</Button>
					{isDemo ? (
						<Button asChild size="sm" className={cn("h-9 rounded-full px-4", FOCUS)}>
							<Link href="/signup">Audit your business</Link>
						</Button>
					) : (
						<RunScanButton label="Run fresh scan" className="h-9" />
					)}
				</>
			}
		/>
	);

	if (!hasResearch) {
		return (
			<Page>
				{intro}
				<EmptyResearchState
					kind="overview"
					businessName={business.name && business.name !== "Your Business" ? business.name : undefined}
				/>
			</Page>
		);
	}

	const stripProps = {
		results: aiResults,
		questionIds,
		questionText,
		animate: true,
		hrefFor: (engine: string, queryId: string) => `${linkTo("/ai-discovery")}#answer-${engine}-${queryId}`,
	};

	return (
		<Page>
			{intro}
			{needsCustomSetup && sessionUser?.businessName ? (
				<EnginePanel
					eyebrow="Your account workspace"
					title={`Ready to audit ${sessionUser.businessName}?`}
					description={`You are signed in as ${sessionUser.name}. Currently displaying the ${business.name} reference audit below until you launch your first scan for ${sessionUser.businessName}.`}
					action={
						<Button
							asChild
							className="h-9 rounded-full bg-emerald-500 px-4 text-xs font-semibold text-emerald-950 hover:bg-emerald-400"
						>
							<Link href="/onboarding">Configure &amp; scan {sessionUser.businessName}</Link>
						</Button>
					}
				/>
			) : null}
			{!isDemo ? <LiveScanBanner /> : null}

			{/* Hero: the three numbers, then every AI answer as one tile with the questions beside it. */}
			<Section>
				<div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-3">
					<Stat
						label="Recommended"
						value={`${rec} of ${total}`}
						hint={`${recPct}% of answers. Named at all in ${mentioned} (${overview.mentionRatePct}%).`}
						tone={recTone}
					/>
					<Stat
						label="Usual rank when recommended"
						value={avgPos == null ? "–" : `About ${ordinal(Math.max(1, Math.round(avgPos)))}`}
						hint={topComp?.avgPosition != null ? `${topComp.name}: ${rankRange(topComp.avgPosition)}` : undefined}
						tone={posTone}
					/>
					<div className="min-w-0">
						<Stat
							label="Top rival"
							value={<span className="block break-words leading-tight">{topComp?.name ?? "None found"}</span>}
							hint={topComp ? `Recommended in ${topComp.recommendedCount} of ${total} answers` : undefined}
						/>
					</div>
				</div>

				<div className="mt-8 border-t border-gray-100 pt-7 dark:border-white/10">
					<div className="mb-5 space-y-1">
						<h2 className="text-base font-semibold tracking-tight text-gray-950 lg:text-[1.125rem] dark:text-gray-50">Every answer AI gave</h2>
						<p className="max-w-[78ch] text-sm leading-relaxed text-gray-500 lg:text-[15px] dark:text-gray-400">
							Each tile is one answer to one question. Select a tile to read that answer.
						</p>
					</div>
					<div className="grid gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[minmax(0,33rem)_minmax(0,1fr)]">
						<div className="min-w-0">
							<div className="sm:hidden">
								<AnswerStrip {...stripProps} size="md" />
							</div>
							<div className="hidden sm:block">
								<AnswerStrip {...stripProps} size="lg" />
							</div>
						</div>
						<ol className="min-w-0 space-y-3 text-sm leading-snug text-gray-700 lg:border-l lg:border-gray-100 lg:pl-10 lg:text-[15px] dark:text-gray-300 dark:lg:border-white/10">
							{bundle.queries.map((q, i) => (
								<li key={q.id} className="flex gap-3">
									<span className="w-5 shrink-0 text-right text-xs leading-6 font-medium text-gray-500 tabular-nums lg:text-sm dark:text-gray-400">
										{i + 1}
									</span>
									<span className="max-w-[78ch]">{q.text}</span>
								</li>
							))}
						</ol>
					</div>
				</div>
			</Section>

			{/* What's happening and the first fix */}
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
				<Section title="What's happening" className="flex flex-col">
					<p className="max-w-[78ch] text-[15px] leading-relaxed text-gray-700 lg:text-base dark:text-gray-300">
						{firstSentences(overview.whatsHappening, 2)}
					</p>
					<dl className="mt-6 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 dark:border-white/10">
						<div className="min-w-0">
							<dt className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">Tested</dt>
							<dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums lg:text-[15px] dark:text-gray-100">
								{questions} questions × {engines.length} AIs
							</dd>
							{engines.length ? (
								<dd className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">{listJoin(engines)}</dd>
							) : null}
						</div>
						<div className="min-w-0">
							<dt className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">Web evidence</dt>
							<dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums lg:text-[15px] dark:text-gray-100">
								{olostep.evidence.length} verified sources
							</dd>
							<dd className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">Read by Olostep</dd>
						</div>
					</dl>

					<div className="mt-6 flex flex-1 flex-col justify-end">
						<div className="border-t border-gray-100 pt-5 dark:border-white/10">
							<div className="flex items-start justify-between gap-4">
								<h3 className="text-sm font-semibold text-gray-950 dark:text-gray-50">On your website</h3>
								<Verdict tone={journey ? (journey.goalCompleted ? "good" : "bad") : "neutral"}>{journeyLabel}</Verdict>
							</div>
							<p className="mt-1.5 max-w-[70ch] text-[15px] leading-relaxed text-gray-900 dark:text-gray-100">
								{journeyLine ?? "No major problems on the website."}
							</p>
							<p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
								Seen by a test shopper: {journey?.personaName ?? bundle.personas[0]?.name ?? "a customer"}
							</p>
							<div className="mt-2">
								<Link href={linkTo("/customer-journey")} className={LINK}>
									See the customer journey
								</Link>
							</div>
						</div>
					</div>
				</Section>

				<Section
					title="Fix this first"
					action={
						topAction ? (
							<Verdict tone={PRIORITY[topAction.priority].tone}>{PRIORITY[topAction.priority].label}</Verdict>
						) : null
					}
					className="flex flex-col"
				>
					{topAction ? (
						<div className="flex flex-1 flex-col">
							<p className="text-[15px] leading-snug font-semibold text-gray-950 dark:text-gray-50">
								{topAction.title}
							</p>
							<div className="mt-2">
								<EffortChip action={topAction} />
							</div>
							<p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{topAction.reason}</p>
							{topAction.expectedImpact ? (
								<p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
									<span className="font-medium text-gray-900 dark:text-gray-100">What it changes: </span>
									{topAction.expectedImpact}
								</p>
							) : null}
							{fileCount || topAction.selfServeUrl ? (
								<div className="mt-2 flex flex-wrap items-center gap-x-5">
									{fileCount ? (
										<Link href={linkTo("/fix-kit#files")} className={LINK}>
											Get the {fileCount} ready file{fileCount === 1 ? "" : "s"}
										</Link>
									) : null}
									{topAction.selfServeUrl ? (
										<SourceLink url={topAction.selfServeUrl} label="Open your listing" className={cn("min-h-9", FOCUS)} />
									) : null}
								</div>
							) : null}

							{nextActions.length ? (
								<div className="mt-5 border-t border-gray-100 pt-4 dark:border-white/10">
									<p className="text-xs text-gray-500 dark:text-gray-400">Then</p>
									<div className="mt-1 divide-y divide-gray-100 dark:divide-white/10">
										{nextActions.map((action) => (
											<details key={action.id} className="group py-1">
												<summary
													className={cn(
														"flex min-h-9 cursor-pointer list-none items-start gap-2 rounded-md py-2 text-sm text-gray-800 hover:text-gray-950 dark:text-gray-200 [&::-webkit-details-marker]:hidden",
														FOCUS,
													)}
												>
													<ChevronRight
														className="mt-0.5 size-4 shrink-0 text-gray-400 transition-transform group-open:rotate-90 motion-reduce:transition-none"
														aria-hidden
													/>
													<span className="min-w-0 flex-1 leading-snug font-medium">{action.title}</span>
													<Verdict tone={PRIORITY[action.priority].tone} className="ml-2">
														{PRIORITY[action.priority].label}
													</Verdict>
												</summary>
												<div className="space-y-2 pb-3 pl-6">
													<p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">{action.reason}</p>
													<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
														<EffortChip action={action} />
														{action.selfServeUrl ? (
															<SourceLink
																url={action.selfServeUrl}
																label="Open your listing"
																className={cn("min-h-9 sm:min-h-0", FOCUS)}
															/>
														) : null}
													</div>
												</div>
											</details>
										))}
									</div>
								</div>
							) : null}

							<div className="mt-auto pt-3">
								<Link href={linkTo("/fix-kit")} className={LINK}>
									See all {actions.length} fixes
								</Link>
							</div>
						</div>
					) : (
						<p className="text-sm text-gray-500">No fixes yet. They appear after the next audit.</p>
					)}
				</Section>
			</div>

			{/* AI builds its answers from the platforms the owner already manages. */}
			{placeFacts.length ? (
				<Section
					title="AI reads the places your customers already use"
					description="Olostep traced where the answers above come from."
				>
					<div className="grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-3">
						{placeFacts.map((f) => (
							<Stat key={f.id} label={f.label} value={f.value} hint={f.hint} tone={f.tone} />
						))}
					</div>
					<div className="mt-7 flex flex-col gap-2 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 dark:border-white/10">
						<p className="max-w-[70ch] text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">
							The fixes are on platforms you already manage: your delivery listing, your Google reviews and your
							website.
						</p>
						<Link href={linkTo("/fix-kit")} className={cn(LINK, "shrink-0")}>
							See what to fix
						</Link>
					</div>
				</Section>
			) : null}

			{/* Who AI recommends + how AI describes you */}
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-start">
				<Section
					title="Who AI recommends"
					description={`How often each business shows up in the ${total} AI answers.`}
					padded={false}
					className="min-w-0 lg:col-span-3"
				>
					<Landscape rows={landscape} total={total} />
					<p className="px-6 pt-4 pb-6 text-xs leading-relaxed text-gray-500 sm:px-7 dark:text-gray-400">
						Recommended counts answers where AI suggested the place. Mentions counts every answer that named it.
					</p>
				</Section>

				<Section
					title="How AI describes you"
					description={`What ${listJoin(engines) || "AI"} say most about ${business.name}.`}
					className="lg:col-span-2"
				>
					<Perception {...perception} businessName={business.name} />
				</Section>
			</div>
		</Page>
	);
}

/** Who can do the fix: the same chip as on the What to fix page. */
function EffortChip({ action }: { action: PickedActionItem }) {
	return <Chip>{action.noDeveloper ? "No developer needed" : "Needs your developer"}</Chip>;
}

function Landscape({ rows, total }: { rows: LandscapeRow[]; total: number }) {
	const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "recommended", dir: "desc" });

	const sorted = useMemo(() => {
		const factor = sort.dir === "asc" ? 1 : -1;
		const other: SortKey = sort.key === "recommended" ? "mentions" : "recommended";
		return [...rows].sort((a, b) => {
			const diff = (a[sort.key] - b[sort.key]) * factor;
			if (diff !== 0) return diff;
			return b[other] - a[other] || a.name.localeCompare(b.name);
		});
	}, [rows, sort]);

	const max = Math.max(total, ...rows.map((r) => r.recommended), 1);

	const header = (key: SortKey, label: string) => {
		const active = sort.key === key;
		const Icon = active && sort.dir === "asc" ? ArrowUp : ArrowDown;
		return (
			<th
				scope="col"
				aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
				className="px-2 py-0 text-right font-normal last:pr-5 sm:px-3 sm:last:pr-7"
			>
				<button
					type="button"
					onClick={() =>
						setSort((s) => (s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }))
					}
					className={cn(
						"inline-flex h-9 items-center gap-1 rounded-sm whitespace-nowrap hover:text-gray-900 dark:hover:text-gray-100",
						FOCUS,
						active && "text-gray-900 dark:text-gray-100",
					)}
				>
					<Icon className={cn("size-3", active ? "opacity-100" : "opacity-0")} aria-hidden />
					{label}
				</button>
			</th>
		);
	};

	return (
		<table className="w-full text-sm lg:text-[15px]">
			<thead className="border-y border-gray-100 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400">
				<tr>
					<th scope="col" className="py-2.5 pr-2 pl-5 text-left font-normal sm:pr-3 sm:pl-7">
						Business
					</th>
					{header("recommended", "Recommended")}
					{header("mentions", "Mentions")}
				</tr>
			</thead>
			<tbody className="divide-y divide-gray-100 dark:divide-white/10">
				{sorted.map((row) => (
					<tr key={row.name} className={cn(row.isBrand && "bg-stone-50/80 dark:bg-white/[0.03]")}>
						<td className="py-3 pr-2 pl-5 sm:pr-3 sm:pl-7">
							<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
								<span className={cn("break-words text-gray-900 dark:text-gray-100", row.isBrand && "font-semibold")}>
									{row.name}
								</span>
								{row.isBrand ? (
									<span className="shrink-0 rounded-md bg-gray-900 px-1.5 py-px text-[11px] font-medium text-white dark:bg-white dark:text-gray-900">
										You
									</span>
								) : null}
							</span>
						</td>
						<td className="w-px px-2 py-3 whitespace-nowrap sm:px-3">
							<span className="flex items-center justify-end gap-3">
								<span className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-gray-100 sm:block dark:bg-white/10">
									<span
										className={cn(
											"block h-full rounded-full",
											row.isBrand ? "bg-gray-900 dark:bg-gray-100" : "bg-gray-300 dark:bg-gray-600",
										)}
										style={{ width: `${(row.recommended / max) * 100}%` }}
									/>
								</span>
								<span className="w-14 text-right text-gray-900 tabular-nums dark:text-gray-100">
									{row.recommended}
									<span className="text-gray-500 dark:text-gray-400"> of {total}</span>
								</span>
							</span>
						</td>
						<td className="w-px py-3 pr-5 pl-2 text-right whitespace-nowrap text-gray-700 tabular-nums sm:pr-7 sm:pl-3 dark:text-gray-300">
							{row.mentions}
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

function Perception({
	bestKnownFor,
	pricingPerception,
	coreClaims,
	businessName,
}: {
	bestKnownFor: string | null;
	pricingPerception: string;
	coreClaims: string[];
	businessName: string;
}) {
	const pricing = pricingPerception !== "not_mentioned" ? (PRICING_LABEL[pricingPerception] ?? pricingPerception) : null;
	if (!bestKnownFor && !pricing && coreClaims.length === 0) {
		return <p className="text-sm text-gray-500">AI has not described {businessName} in detail yet.</p>;
	}
	return (
		<dl className="divide-y divide-gray-100 dark:divide-white/10">
			{bestKnownFor ? (
				<div className="pb-4">
					<dt className="text-xs text-gray-500 dark:text-gray-400">Best known for</dt>
					<dd className="mt-1 text-[15px] leading-snug font-medium text-gray-950 dark:text-gray-50">
						{capitalize(bestKnownFor)}
					</dd>
				</div>
			) : null}
			{pricing ? (
				<div className="flex items-baseline justify-between gap-4 py-3">
					<dt className="text-xs text-gray-500 dark:text-gray-400">Price level</dt>
					<dd className="text-sm font-medium text-gray-900 dark:text-gray-100">{pricing}</dd>
				</div>
			) : null}
			{coreClaims.length ? (
				<div className="py-4">
					<dt className="text-xs text-gray-500 dark:text-gray-400">What AI says</dt>
					<dd className="mt-2">
						<ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-gray-700 marker:text-gray-300 dark:text-gray-300 dark:marker:text-gray-600">
							{coreClaims.slice(0, 3).map((claim) => (
								<li key={claim}>{capitalize(claim)}</li>
							))}
						</ul>
					</dd>
				</div>
			) : null}
		</dl>
	);
}
