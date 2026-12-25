"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import {
	AnswerStrip,
	EnginePanel,
	PANEL,
	Page,
	PageIntro,
	Section,
	SourceLink,
	Stat,
	StatRow,
	type Tone,
	Verdict,
	buttonClass,
} from "@/components/picked/primitives";
import {
	LiveScanBanner,
	RunScanButton,
} from "@/components/picked/scan-controls";
import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
import type {
	PickedActionItem,
	PickedBundle,
	PickedPlatformComparison,
} from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";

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

const PRIORITY: Record<
	PickedActionItem["priority"],
	{ tone: Tone; label: string }
> = {
	critical: { tone: "bad", label: "Critical" },
	high: { tone: "warn", label: "High" },
	medium: { tone: "neutral", label: "Medium" },
};

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white";

/** A link inside running text: underlined, quiet until hovered. */
const LINK = cn(
	"inline-flex min-h-9 items-center rounded-sm text-sm font-medium text-gray-950 underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-gray-500 sm:min-h-0 dark:text-gray-50 dark:decoration-gray-600 dark:hover:decoration-gray-300",
	FOCUS,
);

/** Hairline used between sub-areas of one panel. */
const RULE = "border-stone-200 dark:border-white/10";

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
	return lo === hi
		? `about ${ordinal(lo)}`
		: `about ${ordinal(lo)} to ${ordinal(hi)}`;
}

function bare(domain: string): string {
	return domain.replace(/^www\./, "");
}

/** Sentences of a paragraph. Splits only where a sentence end is followed by a capital, so "smashlahore.pk" and "#3.6" stay whole. */
function sentences(text: string): string[] {
	return text
		.trim()
		.split(/(?<=[.!?])\s+(?=[A-Z"“(])/)
		.filter(Boolean);
}

/** "3,000+ ratings" / "1,306 Google reviews" from one side of a platform comparison. */
function reviewCount(
	side: PickedPlatformComparison["business"],
): string | null {
	if (side.reviews == null) return side.reviewsText ?? null;
	const plus = side.reviewsText?.trim().endsWith("+") ? "+" : "";
	const noun =
		side.reviewsSource === "Google"
			? "Google reviews"
			: side.reviewsSource === "platform"
				? "ratings"
				: "reviews";
	return `${fmt(side.reviews)}${plus} ${noun}`;
}

/** "a source in 9 of 13 AI answers", or "linked 23 times by AI" when the answer count is missing. */
function sourceReach(
	answers: number | undefined,
	links: number,
	total: number,
): string {
	return answers != null
		? `a source in ${answers} of ${total} AI answers`
		: `linked ${links} times by AI`;
}

interface PlaceFact {
	id: string;
	label: string;
	value: string;
	hint: string;
}

type SortKey = "recommended" | "mentions";

interface LandscapeRow {
	name: string;
	isBrand: boolean;
	recommended: number;
	mentions: number;
}

/** One cell per answer, as on the landing page: green cells are answers that recommended the business. */
function Meter({
	value,
	total,
	label,
}: { value: number; total: number; label: string }) {
	if (total <= 0) return null;
	if (total > 40) {
		return (
			<div
				role="img"
				aria-label={label}
				className="h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-white/10"
			>
				<div
					className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
					style={{ width: `${Math.min(100, (value / total) * 100)}%` }}
				/>
			</div>
		);
	}
	return (
		<div role="img" aria-label={label} className="flex gap-[3px]">
			{Array.from({ length: total }, (_, i) => (
				<span
					key={i}
					className={cn(
						"h-1.5 flex-1 rounded-full",
						i < value
							? "bg-emerald-600 dark:bg-emerald-500"
							: "bg-stone-200 dark:bg-white/10",
					)}
				/>
			))}
		</div>
	);
}

/** A label and its value on one hairline row (stacked on phones). */
function Fact({
	label,
	hint,
	children,
}: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
	return (
		<div className="grid gap-1 py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
			<dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
			<dd className="min-w-0 text-sm leading-relaxed text-gray-950 dark:text-gray-100">
				{children}
				{hint ? (
					<span className="mt-0.5 block text-[0.8125rem] text-gray-500 dark:text-gray-400">
						{hint}
					</span>
				) : null}
			</dd>
		</div>
	);
}

export function OverviewClient({ bundle }: { bundle: PickedBundle }) {
	const {
		business,
		overview,
		competitors,
		aiResults,
		olostep,
		customerJourneys,
		actions,
	} = bundle;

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
			if (
				pricing === "not_mentioned" &&
				p.pricingPerception &&
				p.pricingPerception !== "not_mentioned"
			) {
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
			const listing = comparisons.find(
				(c) => bare(c.domain) === domain,
			)?.business;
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
				value:
					top.answers != null
						? `${top.answers} of ${total}`
						: `${top.citations} links`,
				hint:
					top.answers != null
						? `AI answers used it as a source.${yours}`
						: `AI linked to it more than to any other site.${yours}`,
			});
		}

		const google = comparisons.find(
			(c) =>
				c.business.reviewsSource === "Google" && c.competitor.reviews != null,
		);
		if (
			google &&
			google.business.reviews != null &&
			google.competitor.reviews != null
		) {
			const domain = bare(google.domain);
			facts.push({
				id: "google-reviews",
				label: `Google reviews quoted on ${domain}`,
				value: `${fmt(google.competitor.reviews)} vs ${fmt(google.business.reviews)}`,
				hint: `${google.competitor.name} vs you, on a site that is ${sourceReach(google.aiAnswers, google.aiCitations, total)}.`,
			});
		}

		const withCards = aiResults.filter((r) => (r.places?.length ?? 0) > 0);
		if (withCards.length) {
			const name = business.name.toLowerCase();
			const shown = withCards.filter((r) =>
				r.places?.some((p) => p.toLowerCase().includes(name)),
			).length;
			const who = listJoin(
				Array.from(
					new Set(withCards.map((r) => ENGINE_LABEL[r.engine] ?? r.engine)),
				),
			);
			facts.push({
				id: "map-cards",
				label: `Map cards in ${who} answers`,
				value: `${shown} of ${withCards.length}`,
				hint: `${who} showed map cards in ${withCards.length} answer${withCards.length === 1 ? "" : "s"}; ${business.name} appeared in ${shown}.`,
			});
		}
		return facts;
	}, [
		aiResults,
		business.name,
		olostep.aiCitedDomains,
		olostep.platformComparisons,
		total,
	]);

	const engines = useMemo(() => {
		const ids = [
			...(overview.enginesTested ?? []),
			...aiResults.map((r) => r.engine),
		];
		return Array.from(new Set(ids)).map((e) => ENGINE_LABEL[e] ?? e);
	}, [aiResults, overview.enginesTested]);

	const questionText = useMemo(
		() => Object.fromEntries(bundle.queries.map((q) => [q.id, q.text])),
		[bundle.queries],
	);
	const questionIds = useMemo(
		() => bundle.queries.map((q) => q.id),
		[bundle.queries],
	);

	const hasResearch =
		aiResults.length > 0 ||
		olostep.evidence.length > 0 ||
		customerJourneys.length > 0;
	const journey = customerJourneys[0];
	const topComp = overview.topCompetitor;
	const rec = overview.recommendedCount;
	const questions = overview.questionsCount ?? bundle.queries.length;
	const asked = questions * engines.length;
	const mentioned = aiResults.length
		? brandStats.mentionedCount
		: Math.round((overview.mentionRatePct * total) / 100);

	const summary = useMemo(() => {
		if (!total) return null;
		const parts: string[] = [];
		if (topComp) {
			if (topComp.recommendedCount > rec) {
				parts.push(
					`${topComp.name} is recommended in ${topComp.recommendedCount} of ${total}.`,
				);
			} else if (topComp.recommendedCount === rec) {
				parts.push(`${topComp.name} is recommended just as often.`);
			} else {
				parts.push(
					`That is more than any rival; ${topComp.name} is next with ${topComp.recommendedCount}.`,
				);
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

	/** The "what's happening" story without the sentence the page title already says. */
	const story = useMemo(() => {
		const all = sentences(overview.whatsHappening ?? "");
		const fresh = all.filter((s) => !s.includes(`${rec} of ${total}`));
		const use = fresh.length ? fresh : all;
		return { lead: use[0] ?? "", rest: use.slice(1, 2).join(" ") };
	}, [overview.whatsHappening, rec, total]);

	const recPct = overview.aiVisibilityPct;
	const avgPos = overview.averagePosition;

	const topAction =
		actions.find((a) => a.id === overview.topAction?.id) ??
		overview.topAction ??
		actions[0] ??
		null;
	const nextActions = actions.filter((a) => a.id !== topAction?.id).slice(0, 2);

	const fixKit = bundle.fixKit ?? null;
	const fileCount = fixKit?.files.length ?? 0;

	const journeyLabel = journey
		? journey.goalCompleted
			? "Smooth"
			: `${journey.frictionPoints.length} blocker${journey.frictionPoints.length === 1 ? "" : "s"}`
		: "Not run";
	const journeyLine =
		journey?.headline ??
		journey?.plain?.headline ??
		journey?.plain?.friction?.[0] ??
		journey?.frictionPoints?.[0];
	const shopper = journey?.personaName ?? bundle.personas[0]?.name;

	const { isDemo, basePath, sessionUser } = useWorkspaceMode();
	const linkTo = (href: string) => withWorkspaceBase(basePath, href);
	const needsCustomSetup =
		!isDemo &&
		Boolean(sessionUser?.businessName) &&
		sessionUser?.businessName?.trim().toLowerCase() !==
			business.name.trim().toLowerCase();

	const intro = (
		<PageIntro
			eyebrow={
				isDemo
					? "SMASH live demo · AI discovery overview"
					: "Your workspace · AI discovery overview"
			}
			title={
				hasResearch && total
					? `AI recommends ${business.name} in ${rec} of ${total} answers`
					: `Does AI pick ${business.name}?`
			}
			summary={
				hasResearch
					? summary
					: "No audit results yet. Add the questions your customers ask, then run an audit to see how often AI recommends you."
			}
			actions={
				<>
					{hasResearch ? (
						<Link
							href={linkTo("/ai-discovery")}
							className={buttonClass("secondary")}
						>
							See every answer
						</Link>
					) : null}
					<Link
						href={
							hasResearch
								? linkTo("/why-you-lost")
								: isDemo
									? "/signup"
									: "/onboarding"
						}
						className={buttonClass(hasResearch ? "secondary" : "primary")}
					>
						{hasResearch
							? "See why you lost"
							: isDemo
								? "Audit your business"
								: "Set up an audit"}
					</Link>
					{hasResearch ? (
						isDemo ? (
							<Link href="/signup" className={buttonClass("primary")}>
								Audit your business
							</Link>
						) : (
							<RunScanButton
								label="Run fresh scan"
								className="h-10 rounded-full px-4.5 text-sm"
							/>
						)
					) : null}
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
					businessName={
						business.name && business.name !== "Your Business"
							? business.name
							: undefined
					}
				/>
			</Page>
		);
	}

	const stripProps = {
		results: aiResults,
		questionIds,
		questionText,
		animate: true,
		hrefFor: (engine: string, queryId: string) =>
			`${linkTo("/ai-discovery")}#answer-${engine}-${queryId}`,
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
						<Link
							href="/onboarding"
							className={buttonClass(
								"secondary",
								"sm",
								"bg-white text-gray-950 hover:bg-stone-100",
							)}
						>
							Configure &amp; scan {sessionUser.businessName}
						</Link>
					}
				/>
			) : null}
			{!isDemo ? <LiveScanBanner /> : null}

			{/* The report: three figures, then every AI answer as one tile beside the questions. */}
			<section aria-label="Audit results" className={PANEL}>
				<div className="px-6 py-1 sm:px-8 sm:py-8">
					<StatRow>
						<div className="flex flex-col">
							<Stat
								label="Recommended"
								value={`${rec} of ${total}`}
								hint={`${recPct}% of answers. Named at all in ${mentioned} (${overview.mentionRatePct}%).`}
							/>
							<div className="mt-auto pt-5">
								<Meter
									value={rec}
									total={total}
									label={`${business.name} recommended in ${rec} of ${total} answers`}
								/>
							</div>
						</div>
						<Stat
							label="Usual rank when recommended"
							value={
								avgPos == null
									? "Not ranked"
									: `About ${ordinal(Math.max(1, Math.round(avgPos)))}`
							}
							hint={
								topComp?.avgPosition != null
									? `${topComp.name}: ${rankRange(topComp.avgPosition)}`
									: undefined
							}
						/>
						<div className="flex min-w-0 flex-col">
							<Stat
								label="Top rival"
								value={
									<span className="break-words">
										{topComp?.name ?? "None found"}
									</span>
								}
								hint={
									topComp
										? `Recommended in ${topComp.recommendedCount} of ${total}`
										: undefined
								}
							/>
							{topComp ? (
								<div className="mt-auto pt-5">
									<Meter
										value={topComp.recommendedCount}
										total={total}
										label={`${topComp.name} recommended in ${topComp.recommendedCount} of ${total} answers`}
									/>
								</div>
							) : null}
						</div>
					</StatRow>
				</div>

				<div className={cn("border-t px-6 py-7 sm:px-8 sm:py-8", RULE)}>
					<div className="mb-6 space-y-1">
						<h2 className="font-display text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50">
							Every answer AI gave
						</h2>
						<p className="max-w-[68ch] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
							Each tile is one answer to one question. Select a tile to read
							that answer.
						</p>
					</div>
					<div className="grid lg:grid-cols-[28rem_minmax(0,1fr)]">
						<div className={cn("min-w-0 lg:border-r lg:pr-10", RULE)}>
							<div className="sm:hidden">
								<AnswerStrip {...stripProps} size="md" />
							</div>
							<div className="hidden sm:block">
								<AnswerStrip {...stripProps} size="lg" />
							</div>
						</div>
						<div
							className={cn(
								"mt-7 min-w-0 border-t pt-6 lg:mt-0 lg:border-t-0 lg:pt-0 lg:pl-10",
								RULE,
							)}
						>
							<h3 className="text-[0.9375rem] font-medium text-gray-950 dark:text-gray-50">
								The {bundle.queries.length} questions
							</h3>
							<ol className="mt-3 space-y-1.5">
								{bundle.queries.map((q, i) => (
									<li key={q.id} className="flex gap-3">
										<span className="mt-px inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[0.8125rem] font-medium text-gray-700 tabular-nums dark:bg-white/10 dark:text-gray-300">
											{i + 1}
										</span>
										<p className="max-w-[70ch] pt-0.5 text-sm leading-5 text-gray-700 dark:text-gray-300">
											{q.text}
										</p>
									</li>
								))}
							</ol>
						</div>
					</div>
				</div>
			</section>

			{/* What's happening and the first fix */}
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
				<Section title="What's happening" className="flex flex-col">
					<div className="flex flex-1 flex-col">
						{story.lead ? (
							<p className="text-[1.0625rem] leading-snug font-medium text-pretty text-gray-950 dark:text-gray-50">
								{story.lead}
							</p>
						) : null}
						{story.rest ? (
							<p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
								{story.rest}
							</p>
						) : null}

						<dl
							className={cn(
								"mt-5 divide-y border-y",
								RULE,
								"divide-stone-200 dark:divide-white/10",
							)}
						>
							<Fact
								label="Tested"
								hint={engines.length ? listJoin(engines) : undefined}
							>
								<span className="tabular-nums">
									{questions} questions, {engines.length} AI{" "}
									{engines.length === 1 ? "app" : "apps"}
								</span>
							</Fact>
							<Fact label="Web evidence" hint="Read by Olostep">
								<span className="tabular-nums">
									{olostep.evidence.length} verified sources
								</span>
							</Fact>
							<Fact
								label="Your website"
								hint={
									shopper ? `Tested by a robot shopper: ${shopper}` : undefined
								}
							>
								<span className="flex flex-col items-start gap-1.5">
									<Verdict
										tone={
											journey
												? journey.goalCompleted
													? "good"
													: "bad"
												: "neutral"
										}
									>
										{journeyLabel}
									</Verdict>
									<span>
										{journeyLine ?? "No major problems on the website."}
									</span>
								</span>
							</Fact>
						</dl>

						<div className="mt-auto pt-6">
							<Link
								href={linkTo("/customer-journey")}
								className={buttonClass("secondary", "sm")}
							>
								See the customer journey
							</Link>
						</div>
					</div>
				</Section>

				<Section
					title="Fix this first"
					action={
						topAction ? (
							<Verdict tone={PRIORITY[topAction.priority].tone}>
								{PRIORITY[topAction.priority].label}
							</Verdict>
						) : null
					}
					className="flex flex-col"
				>
					{topAction ? (
						<div className="flex flex-1 flex-col">
							<p className="text-[1.0625rem] leading-snug font-medium text-pretty text-gray-950 dark:text-gray-50">
								{topAction.title}
							</p>
							<p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
								{topAction.reason}
							</p>

							<dl
								className={cn(
									"mt-5 divide-y border-y",
									RULE,
									"divide-stone-200 dark:divide-white/10",
								)}
							>
								{topAction.expectedImpact ? (
									<Fact label="What it changes">
										{topAction.expectedImpact}
									</Fact>
								) : null}
								<Fact label="Who can do it">{effortLabel(topAction)}</Fact>
								{topAction.selfServeUrl ? (
									<Fact label="Where">
										<SourceLink
											url={topAction.selfServeUrl}
											label="Open your listing"
											className={FOCUS}
										/>
									</Fact>
								) : null}
							</dl>

							{nextActions.length ? (
								<div className="mt-5">
									<h3 className="text-sm text-gray-500 dark:text-gray-400">
										Then
									</h3>
									<div className="mt-1 divide-y divide-stone-200 dark:divide-white/10">
										{nextActions.map((action) => (
											<details key={action.id} className="group">
												<summary
													className={cn(
														"flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-md py-2 text-sm text-gray-950 hover:bg-stone-50 dark:text-gray-100 dark:hover:bg-white/5 [&::-webkit-details-marker]:hidden",
														FOCUS,
													)}
												>
													<ChevronRight
														className="size-4 shrink-0 text-gray-400 transition-transform group-open:rotate-90 motion-reduce:transition-none"
														strokeWidth={1.75}
														aria-hidden
													/>
													<span className="min-w-0 flex-1 leading-snug">
														{action.title}
													</span>
													<Verdict tone={PRIORITY[action.priority].tone}>
														{PRIORITY[action.priority].label}
													</Verdict>
												</summary>
												<div className="space-y-2 pb-4 pl-[1.625rem]">
													<p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
														{action.reason}
													</p>
													<p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-gray-500 dark:text-gray-400">
														<span>{effortLabel(action)}</span>
														{action.selfServeUrl ? (
															<SourceLink
																url={action.selfServeUrl}
																label="Open your listing"
																className={cn("min-h-9 sm:min-h-0", FOCUS)}
															/>
														) : null}
													</p>
												</div>
											</details>
										))}
									</div>
								</div>
							) : null}

							<div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-6">
								{fileCount ? (
									<Link
										href={linkTo("/fix-kit#files")}
										className={buttonClass("primary", "sm")}
									>
										Get the {fileCount} ready file{fileCount === 1 ? "" : "s"}
									</Link>
								) : null}
								<Link
									href={linkTo("/fix-kit")}
									className={fileCount ? LINK : buttonClass("primary", "sm")}
								>
									See all {actions.length} fixes
								</Link>
							</div>
						</div>
					) : (
						<p className="text-sm text-gray-500 dark:text-gray-400">
							No fixes yet. They appear after the next audit.
						</p>
					)}
				</Section>
			</div>

			{/* AI builds its answers from the platforms the owner already manages. */}
			{placeFacts.length ? (
				<Section
					title="AI reads the places your customers already use"
					description="Olostep traced where the answers above come from."
				>
					<StatRow className="-my-5 sm:my-0">
						{placeFacts.map((f) => (
							<Stat key={f.id} label={f.label} value={f.value} hint={f.hint} />
						))}
					</StatRow>
					<div
						className={cn(
							"mt-8 flex flex-col items-start gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8",
							RULE,
						)}
					>
						<p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-gray-950 dark:text-gray-100">
							The fixes are on platforms you already manage: your delivery
							listing, your Google reviews and your website.
						</p>
						<Link
							href={linkTo("/fix-kit")}
							className={buttonClass("secondary", "sm")}
						>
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
					<p className="px-6 pt-4 pb-6 text-[0.8125rem] leading-relaxed text-gray-500 sm:px-8 dark:text-gray-400">
						Recommended counts answers where AI suggested the place. Mentions
						counts every answer that named it.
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

/** Who can do the fix: the same words as on the What to fix page. */
function effortLabel(action: PickedActionItem): string {
	return action.noDeveloper ? "No developer needed" : "Needs your developer";
}

function Landscape({ rows, total }: { rows: LandscapeRow[]; total: number }) {
	const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
		key: "recommended",
		dir: "desc",
	});

	const sorted = useMemo(() => {
		const factor = sort.dir === "asc" ? 1 : -1;
		const other: SortKey =
			sort.key === "recommended" ? "mentions" : "recommended";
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
				aria-sort={
					active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"
				}
				className="px-2 py-0 text-right font-normal last:pr-6 sm:px-3 sm:last:pr-8"
			>
				<button
					type="button"
					onClick={() =>
						setSort((s) =>
							s.key === key
								? { key, dir: s.dir === "desc" ? "asc" : "desc" }
								: { key, dir: "desc" },
						)
					}
					className={cn(
						"inline-flex h-10 items-center gap-1 rounded-sm whitespace-nowrap hover:text-gray-950 dark:hover:text-gray-100",
						FOCUS,
						active && "text-gray-950 dark:text-gray-100",
					)}
				>
					<Icon
						className={cn("size-3.5", active ? "opacity-100" : "opacity-0")}
						strokeWidth={1.75}
						aria-hidden
					/>
					{label}
				</button>
			</th>
		);
	};

	return (
		<table className="w-full text-sm">
			<thead
				className={cn(
					"border-y text-[0.8125rem] text-gray-500 dark:text-gray-400",
					RULE,
				)}
			>
				<tr>
					<th
						scope="col"
						className="py-0 pr-2 pl-6 text-left font-normal sm:pr-3 sm:pl-8"
					>
						Business
					</th>
					{header("recommended", "Recommended")}
					{header("mentions", "Mentions")}
				</tr>
			</thead>
			<tbody className="divide-y divide-stone-200 dark:divide-white/10">
				{sorted.map((row) => (
					<tr
						key={row.name}
						className={cn(row.isBrand && "bg-stone-50 dark:bg-white/[0.03]")}
					>
						<td className="py-3.5 pr-2 pl-6 sm:pr-3 sm:pl-8">
							<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
								<span
									className={cn(
										"break-words text-gray-950 dark:text-gray-100",
										row.isBrand && "font-semibold",
									)}
								>
									{row.name}
								</span>
								{row.isBrand ? (
									<span className="shrink-0 rounded-full bg-gray-950 px-2 py-px text-[11px] font-medium text-white dark:bg-white dark:text-gray-950">
										You
									</span>
								) : null}
							</span>
						</td>
						<td className="w-px px-2 py-3.5 whitespace-nowrap sm:px-3">
							<span className="flex items-center justify-end gap-4">
								<span className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-stone-100 sm:block dark:bg-white/10">
									<span
										className={cn(
											"block h-full rounded-full",
											row.isBrand
												? "bg-gray-950 dark:bg-gray-100"
												: "bg-stone-300 dark:bg-gray-600",
										)}
										style={{ width: `${(row.recommended / max) * 100}%` }}
									/>
								</span>
								<span className="w-14 text-right text-gray-950 tabular-nums dark:text-gray-100">
									{row.recommended}
									<span className="text-gray-500 dark:text-gray-400">
										{" "}
										of {total}
									</span>
								</span>
							</span>
						</td>
						<td className="w-px py-3.5 pr-6 pl-2 text-right whitespace-nowrap text-gray-700 tabular-nums sm:pr-8 sm:pl-3 dark:text-gray-300">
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
	const pricing =
		pricingPerception !== "not_mentioned"
			? (PRICING_LABEL[pricingPerception] ?? pricingPerception)
			: null;
	if (!bestKnownFor && !pricing && coreClaims.length === 0) {
		return (
			<p className="text-sm text-gray-500 dark:text-gray-400">
				AI has not described {businessName} in detail yet.
			</p>
		);
	}
	return (
		<dl className="-mt-1 divide-y divide-stone-200 dark:divide-white/10">
			{bestKnownFor ? (
				<div className="pb-4">
					<dt className="text-sm text-gray-500 dark:text-gray-400">
						Best known for
					</dt>
					<dd className="mt-1 text-[1.0625rem] leading-snug font-medium text-pretty text-gray-950 dark:text-gray-50">
						{capitalize(bestKnownFor)}
					</dd>
				</div>
			) : null}
			{pricing ? (
				<div className="flex items-baseline justify-between gap-4 py-3.5">
					<dt className="text-sm text-gray-500 dark:text-gray-400">
						Price level
					</dt>
					<dd className="text-sm font-medium text-gray-950 dark:text-gray-100">
						{pricing}
					</dd>
				</div>
			) : null}
			{coreClaims.length ? (
				<div className="pt-4">
					<dt className="text-sm text-gray-500 dark:text-gray-400">
						What AI says
					</dt>
					<dd className="mt-2">
						<ul className="space-y-2 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
							{coreClaims.slice(0, 3).map((claim) => (
								<li key={claim} className="flex gap-3">
									<span
										aria-hidden
										className="mt-[0.6rem] h-px w-2.5 shrink-0 bg-stone-300 dark:bg-gray-600"
									/>
									<span>{capitalize(claim)}</span>
								</li>
							))}
						</ul>
					</dd>
				</div>
			) : null}
		</dl>
	);
}
