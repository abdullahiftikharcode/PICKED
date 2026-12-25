"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import {
	Chip,
	ChipList,
	EnginePanel,
	Page,
	PageIntro,
	Section,
	SourceLink,
	Verdict,
	buttonClass,
	domainOf,
} from "@/components/picked/primitives";
import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
import type {
	PickedBundle,
	PickedGapExplanation,
	PickedOlostepRequest,
} from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CitationMapSection } from "./citation-map";
import {
	type QuestionOutcome,
	fmtDay,
	fmtInt,
	headlineFinding,
	lostQuestions,
	mainRival,
	outcomeLine,
	partialQuestions,
	questionOutcomes,
	questionTag,
} from "./compare";
import { VsRivalSection } from "./vs-rival";

/**
 * `lostTo` arrives as an array, a comma list, or a printed list ("['A', \"B's\"]")
 * depending on the pipeline run. Always return clean names.
 */
function lostToNames(
	lostTo: PickedGapExplanation["lostTo"] | string[],
): string[] {
	const raw: unknown = lostTo;
	let list: string[];
	if (Array.isArray(raw)) {
		list = raw.map(String);
	} else {
		const text = String(raw ?? "").trim();
		const quoted = text.startsWith("[")
			? [...text.matchAll(/'([^']*)'|"([^"]*)"/g)].map(
					(m) => m[1] ?? m[2] ?? "",
				)
			: [];
		list = quoted.length > 0 ? quoted : text.replace(/^\[|\]$/g, "").split(",");
	}
	return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

/** URL without protocol or trailing slash, for quiet meta lines. */
function shortUrl(url: string): string {
	return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-gray-100";

const ROW_X = "px-6 sm:px-8";

/** Where a claim came from and when Olostep read it: link text, then date, separated by space not dots. */
function SourceMeta({
	url,
	collectedAt,
}: { url: string; collectedAt: string }) {
	const day = fmtDay(collectedAt);
	return (
		<p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
			<span className="break-all">{shortUrl(url)}</span>
			{day ? <span className="whitespace-nowrap">Read {day}</span> : null}
		</p>
	);
}

/** Closed-by-default disclosure with a quiet summary row. */
function Disclosure({
	summary,
	children,
}: { summary: ReactNode; children: ReactNode }) {
	return (
		<details className="group border-t border-stone-200 dark:border-white/10">
			<summary
				className={cn(
					"flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-medium text-gray-950 hover:text-gray-700 dark:text-gray-100 dark:hover:text-white [&::-webkit-details-marker]:hidden",
					ROW_X,
					FOCUS,
					"focus-visible:-outline-offset-2",
				)}
			>
				<span>{summary}</span>
				<ChevronDown
					className="size-4 shrink-0 text-gray-500 transition-transform group-open:rotate-180 motion-reduce:transition-none"
					aria-hidden
				/>
			</summary>
			<div className={cn("pb-4", ROW_X)}>{children}</div>
		</details>
	);
}

/** A labelled group of question rows: a quiet band, then the rows. */
function QuestionGroup({
	title,
	description,
	count,
	children,
}: {
	title: string;
	description?: string;
	count: number;
	children: ReactNode;
}) {
	return (
		<div>
			<div
				className={cn(
					"flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-stone-200 bg-stone-50 py-3 dark:border-white/10 dark:bg-white/[0.03]",
					ROW_X,
				)}
			>
				<div className="min-w-0">
					<h3 className="text-sm font-semibold text-gray-950 dark:text-gray-50">
						{title}
					</h3>
					{description ? (
						<p className="mt-0.5 text-[0.8125rem] text-gray-500 dark:text-gray-400">
							{description}
						</p>
					) : null}
				</div>
				<p className="text-xs text-gray-500 tabular-nums dark:text-gray-400">
					{count} {count === 1 ? "question" : "questions"}
				</p>
			</div>
			<ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
				{children}
			</ul>
		</div>
	);
}

/** One labelled cell in a gap card's reason / action / evidence well. */
function GapCell({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="min-w-0 space-y-2 p-4 sm:p-5">
			<p className="text-[0.8125rem] font-semibold text-gray-950 dark:text-gray-50">
				{label}
			</p>
			{children}
		</div>
	);
}

/**
 * One customer question: how AI answered it for the business, who it picked instead,
 * and (when Olostep investigated it) the likely reason, the fix and the evidence.
 */
function QuestionRow({
	text,
	outcome,
	gap,
}: {
	text: string;
	outcome?: QuestionOutcome;
	gap?: PickedGapExplanation;
}) {
	const rivals =
		outcome && outcome.rivals.length > 0
			? outcome.rivals
			: gap
				? lostToNames(gap.lostTo)
				: [];
	const lost = outcome ? outcome.recommended === 0 : false;
	const line = outcome ? outcomeLine(outcome) : null;
	const tag = outcome ? questionTag(outcome) : null;
	return (
		<li className={cn("py-6", ROW_X)}>
			<div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
				<h4 className="max-w-[72ch] text-[0.9375rem] leading-snug font-semibold text-pretty text-gray-950 dark:text-gray-50">
					&ldquo;{text}&rdquo;
				</h4>
				{outcome ? (
					lost ? (
						<Verdict tone="bad" className="self-start">
							Not recommended
						</Verdict>
					) : (
						<Verdict tone="warn" className="self-start">
							Recommended in {outcome.recommended} of {outcome.answers}
						</Verdict>
					)
				) : null}
			</div>
			{line?.tail || tag ? (
				<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
					{tag ? <Chip className="font-normal">{tag}</Chip> : null}
					{line?.tail ? (
						<p className="text-[0.8125rem] text-gray-500 dark:text-gray-400">
							{line.tail}
						</p>
					) : null}
				</div>
			) : null}
			{rivals.length > 0 ? (
				<div className="mt-3 flex flex-wrap items-center gap-2">
					<span className="text-xs text-gray-500 dark:text-gray-400">
						{lost || !outcome
							? "AI picked instead"
							: "Rivals in the same answers"}
					</span>
					<ChipList items={rivals} max={4} />
				</div>
			) : null}

			{gap ? (
				<>
					<p className="mt-5 max-w-[72ch] text-sm leading-relaxed text-pretty text-gray-700 dark:text-gray-300">
						{gap.problem}
					</p>
					<div className="mt-4 grid divide-y divide-stone-200 rounded-xl bg-stone-50 ring-1 ring-stone-200/70 ring-inset lg:grid-cols-3 lg:divide-x lg:divide-y-0 dark:divide-white/10 dark:bg-white/[0.03] dark:ring-white/10">
						<GapCell label="Likely reason">
							<p className="text-sm leading-relaxed text-pretty text-gray-700 dark:text-gray-300">
								{(() => {
									const reason = gap.interpretation
										.replace(/^likely reason:\s*/i, "")
										.trim();
									return reason.charAt(0).toUpperCase() + reason.slice(1);
								})()}
							</p>
						</GapCell>
						<GapCell label="Recommended action">
							<p className="text-sm leading-relaxed text-pretty text-gray-700 dark:text-gray-300">
								{gap.recommended_action}
							</p>
						</GapCell>
						<GapCell
							label={
								gap.evidence.length > 1
									? `Evidence (${gap.evidence.length})`
									: "Evidence"
							}
						>
							{gap.evidence.length === 0 ? (
								<p className="text-sm text-gray-500 dark:text-gray-400">
									No source attached to this write-up.
								</p>
							) : (
								<ul className="space-y-4">
									{gap.evidence.map((ev) => (
										<li key={ev.url + ev.claim} className="min-w-0 space-y-1">
											<SourceLink
												url={ev.url}
												label={ev.title || domainOf(ev.url)}
												className="text-gray-950 max-sm:min-h-9 dark:text-gray-50"
											/>
											<p className="text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
												{ev.claim}
											</p>
											<SourceMeta url={ev.url} collectedAt={ev.collectedAt} />
										</li>
									))}
								</ul>
							)}
						</GapCell>
					</div>
				</>
			) : null}
		</li>
	);
}

function RequestLog({ requests }: { requests: PickedOlostepRequest[] }) {
	return (
		<ul className="divide-y divide-stone-200 dark:divide-white/10">
			{requests.map((r, i) => (
				<li
					key={`${r.id}-${i}`}
					className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-0.5 py-2.5 text-xs sm:grid-cols-[5.5rem_13rem_minmax(0,1fr)_auto]"
				>
					<span className="font-medium text-gray-700 dark:text-gray-300">
						/{r.endpoint}
					</span>
					<span className="font-mono break-all text-gray-500 dark:text-gray-400">
						{r.id}
					</span>
					<span
						className="col-span-2 truncate text-gray-600 sm:col-span-1 dark:text-gray-400"
						title={r.target}
					>
						{shortUrl(r.target)}
					</span>
					<span className="hidden text-gray-500 tabular-nums sm:inline dark:text-gray-400">
						{fmtDay(r.collectedAt)}
					</span>
				</li>
			))}
		</ul>
	);
}

export function WhyYouLostClient({ bundle }: { bundle: PickedBundle }) {
	const { business, olostep } = bundle;
	const brandDomain = business.websiteUrl ? domainOf(business.websiteUrl) : "";

	const hasInvestigation =
		olostep.gapExplanations.length > 0 || olostep.evidence.length > 0;

	if (!hasInvestigation) {
		return (
			<Page>
				<PageIntro
					title="Why you lost"
					summary="Who AI recommends instead of you, and the pages it read to decide."
				/>
				<EmptyResearchState
					kind="investigation"
					businessName={
						business.id !== "unconfigured" ? business.name : undefined
					}
				/>
			</Page>
		);
	}

	const comparisons = olostep.platformComparisons ?? [];
	const rival = mainRival(comparisons);
	const requests = olostep.requests ?? [];

	const topLostTo = (() => {
		const counts = new Map<string, number>();
		for (const g of olostep.gapExplanations) {
			for (const n of lostToNames(g.lostTo))
				counts.set(n, (counts.get(n) ?? 0) + 1);
		}
		return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
	})();

	const totalAnswers = bundle.aiResults.length;
	const outcomes = questionOutcomes(
		bundle.aiResults,
		bundle.queries,
		business.name,
	);
	const lost = lostQuestions(outcomes);
	const partial = partialQuestions(outcomes);
	const listedIds = new Set([...lost, ...partial].map((o) => o.queryId));
	const gapFor = (queryId: string) =>
		olostep.gapExplanations.find((g) => g.queryId === queryId);
	// Write-ups whose question is not in either list (e.g. no answers collected): kept, shown last.
	const otherGaps = olostep.gapExplanations.filter(
		(g) => !listedIds.has(g.queryId),
	);
	const outcomeFor = (queryId: string) =>
		outcomes.find((o) => o.queryId === queryId);

	const plural = (n: number, one: string, many: string) =>
		`${fmtInt(n)} ${n === 1 ? one : many}`;
	const did = [
		olostep.searchesCount > 0
			? `searched the web ${plural(olostep.searchesCount, "time", "times")}`
			: null,
		olostep.map && olostep.map.urlsCount > 0
			? `found ${plural(olostep.map.urlsCount, "page", "pages")} on ${brandDomain || "your site"}`
			: null,
		olostep.scrapesCount > 0
			? `read ${plural(olostep.scrapesCount, "page", "pages")}, including the sites AI cites most`
			: null,
	].filter((x): x is string => Boolean(x));
	const howWeKnow = `${did.length > 0 ? `Olostep ${did.length > 1 ? `${did.slice(0, -1).join(", ")} and ${did[did.length - 1]}` : did[0]}. ` : ""}Each claim on this page keeps its link and the date it was read.`;

	const { isDemo, basePath } = useWorkspaceMode();
	const linkTo = (href: string) => withWorkspaceBase(basePath, href);
	const finding =
		headlineFinding(comparisons, business.name, totalAnswers) ??
		(topLostTo
			? `AI recommended ${topLostTo} instead of ${business.name} on ${olostep.gapExplanations.length} of the questions we checked. Each reason below links to the page Olostep read.`
			: `Olostep read ${fmtInt(olostep.scrapesCount)} pages AI cites to see who they recommend instead of ${business.name}.`);

	const groups = [
		lost.length > 0,
		partial.length > 0,
		otherGaps.length > 0,
	].filter(Boolean).length;

	return (
		<Page>
			<PageIntro
				eyebrow={
					isDemo
						? "SMASH demo · Olostep investigation"
						: "Olostep evidence & competitor gap"
				}
				title="Why you lost"
				summary={finding}
				actions={
					<>
						<Link
							href={linkTo("/customer-journey")}
							className={buttonClass("secondary")}
						>
							See the customer journey
						</Link>
						<Link href={linkTo("/fix-kit")} className={buttonClass("primary")}>
							See what to fix
						</Link>
					</>
				}
			/>

			<EnginePanel
				eyebrow="Olostep evidence ledger"
				title={`${fmtInt(olostep.scrapesCount)} cited sources investigated`}
				description="Every claim below links to the page Olostep read and the date it read it. The full list of requests is under How we know."
			/>

			<VsRivalSection
				comparisons={comparisons}
				businessName={business.name}
				rival={rival}
				totalAnswers={totalAnswers}
			/>

			<CitationMapSection
				businessName={business.name}
				scrapes={olostep.scrapes ?? []}
				citedDomains={olostep.aiCitedDomains ?? []}
				totalAnswers={totalAnswers}
			/>

			{groups > 0 ? (
				<Section
					padded={false}
					title="Questions AI answered without you"
					description={
						lost.length > 0
							? `${business.name} was not recommended in any answer to ${lost.length} of the ${outcomes.length} customer questions. Worst first, with the rivals AI picked instead.`
							: "Who AI picked for each customer question, the likely reason, and what to change. Every reason links to the page Olostep read."
					}
				>
					{lost.length > 0 ? (
						<QuestionGroup
							title="Not recommended in any answer"
							count={lost.length}
						>
							{lost.map((o) => (
								<QuestionRow
									key={o.queryId}
									text={o.text}
									outcome={o}
									gap={gapFor(o.queryId)}
								/>
							))}
						</QuestionGroup>
					) : null}
					{partial.length > 0 ? (
						<QuestionGroup
							title="Recommended only some of the time"
							description={`AI recommended ${business.name} in some answers to ${partial.length === 1 ? "this question" : `these ${partial.length} questions`}, but not all.`}
							count={partial.length}
						>
							{partial.map((o) => (
								<QuestionRow
									key={o.queryId}
									text={o.text}
									outcome={o}
									gap={gapFor(o.queryId)}
								/>
							))}
						</QuestionGroup>
					) : null}
					{otherGaps.length > 0 ? (
						<QuestionGroup title="Other write-ups" count={otherGaps.length}>
							{otherGaps.map((g) => (
								<QuestionRow
									key={g.id}
									text={g.queryText}
									outcome={outcomeFor(g.queryId)}
									gap={g}
								/>
							))}
						</QuestionGroup>
					) : null}
				</Section>
			) : null}

			<Section padded={false} title="How we know" description={howWeKnow}>
				{olostep.evidence.length > 0 ? (
					<Disclosure
						summary={`All ${olostep.evidence.length} sources Olostep collected`}
					>
						<ul className="divide-y divide-stone-200 dark:divide-white/10">
							{olostep.evidence.map((item, idx) => (
								<li
									key={`${item.sourceUrl}-${idx}`}
									className="space-y-1.5 py-4 first:pt-1"
								>
									<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
										<SourceLink
											url={item.sourceUrl}
											label={item.title || domainOf(item.sourceUrl)}
											className="text-gray-950 max-sm:min-h-9 dark:text-gray-50"
										/>
										<span className="text-xs text-gray-500 dark:text-gray-400">
											{(() => {
												const t = item.sourceType.replace(/[-_]/g, " ");
												return t.charAt(0).toUpperCase() + t.slice(1);
											})()}
										</span>
									</div>
									<p className="max-w-[80ch] text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
										{item.claim}
									</p>
									<SourceMeta
										url={item.sourceUrl}
										collectedAt={item.collectedAt}
									/>
								</li>
							))}
						</ul>
					</Disclosure>
				) : null}

				{requests.length > 0 ? (
					<Disclosure summary={`Olostep request log (${requests.length})`}>
						<RequestLog requests={requests} />
					</Disclosure>
				) : null}
			</Section>
		</Page>
	);
}
