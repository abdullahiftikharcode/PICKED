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
	domainOf,
} from "@/components/picked/primitives";
import { useWorkspaceMode, withWorkspaceBase } from "@/components/picked/workspace-mode";
import type { PickedBundle, PickedGapExplanation, PickedOlostepRequest } from "@/lib/picked/types";
import { Button } from "@picked/ui";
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
	questionTag,
	questionOutcomes,
} from "./compare";
import { VsRivalSection } from "./vs-rival";

/**
 * `lostTo` arrives as an array, a comma list, or a printed list ("['A', \"B's\"]")
 * depending on the pipeline run. Always return clean names.
 */
function lostToNames(lostTo: PickedGapExplanation["lostTo"] | string[]): string[] {
	const raw: unknown = lostTo;
	let list: string[];
	if (Array.isArray(raw)) {
		list = raw.map(String);
	} else {
		const text = String(raw ?? "").trim();
		const quoted = text.startsWith("[") ? [...text.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? "") : [];
		list = quoted.length > 0 ? quoted : text.replace(/^\[|\]$/g, "").split(",");
	}
	return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

/** URL without protocol or trailing slash, for quiet meta lines. */
function shortUrl(url: string): string {
	return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

/** Where a claim came from and when Olostep read it: link text, then date, separated by space not dots. */
function SourceMeta({ url, collectedAt }: { url: string; collectedAt: string }) {
	const day = fmtDay(collectedAt);
	return (
		<p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
			<span className="break-all">{shortUrl(url)}</span>
			{day ? <span className="whitespace-nowrap">Read {day}</span> : null}
		</p>
	);
}

/** Closed-by-default disclosure with a quiet summary row. */
function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
	return (
		<details className="group border-t border-gray-100 dark:border-white/5">
			<summary
				className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-md py-3 text-sm font-medium text-gray-700 hover:text-gray-950 dark:text-gray-300 dark:hover:text-white [&::-webkit-details-marker]:hidden ${FOCUS}`}
			>
				<span>{summary}</span>
				<ChevronDown
					className="size-4 shrink-0 text-gray-500 transition-transform group-open:rotate-180 motion-reduce:transition-none"
					aria-hidden
				/>
			</summary>
			<div className="pb-2">{children}</div>
		</details>
	);
}

/** A titled group of question rows inside the questions section. */
function QuestionGroup({
	title,
	description,
	separated,
	children,
}: {
	title: string;
	description?: string;
	separated: boolean;
	children: ReactNode;
}) {
	return (
		<div className={separated ? "mt-8 border-t border-gray-200/70 pt-7 dark:border-white/10" : ""}>
			<div className="mb-6 space-y-1">
				<h3 className="text-[15px] font-semibold text-gray-950 dark:text-gray-50">{title}</h3>
				{description ? <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p> : null}
			</div>
			<div className="divide-y divide-gray-100 dark:divide-white/5">{children}</div>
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
	const rivals = outcome && outcome.rivals.length > 0 ? outcome.rivals : gap ? lostToNames(gap.lostTo) : [];
	const lost = outcome ? outcome.recommended === 0 : false;
	return (
		<article
			className={`grid gap-6 py-7 first:pt-0 last:pb-0 ${gap ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:gap-10" : ""}`}
		>
			<div className="min-w-0 max-w-[72ch] space-y-4">
				<div className="space-y-2">
					<h3 className="text-[15px] leading-snug font-semibold text-pretty text-gray-950 dark:text-gray-50">
						&ldquo;{text}&rdquo;
					</h3>
					{outcome && questionTag(outcome) ? (
						<Chip className="font-normal">{questionTag(outcome)}</Chip>
					) : null}
					{outcome
						? (() => {
								const line = outcomeLine(outcome);
								return (
									<p className="text-sm text-gray-500 dark:text-gray-400">
										<span
											className={`font-medium ${lost ? "text-rose-700 dark:text-rose-400" : "text-amber-700 dark:text-amber-400"}`}
										>
											{line.head}
										</span>
										{line.tail ? ` ${line.tail}` : null}
									</p>
								);
							})()
						: null}
					{rivals.length > 0 ? (
						<div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-gray-500 dark:text-gray-400">
							<span>{lost || !outcome ? "AI picked instead" : "Rivals in the same answers"}</span>
							<ChipList items={rivals} />
						</div>
					) : null}
				</div>
				{gap ? (
					<>
						<p className="text-[15px] leading-relaxed text-pretty text-gray-700 dark:text-gray-300">{gap.problem}</p>
						<dl className="grid gap-5 sm:grid-cols-2">
							<div className="space-y-1">
								<dt className="text-[13px] font-medium text-gray-900 dark:text-gray-100">Likely reason</dt>
								<dd className="text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
									{gap.interpretation.replace(/^likely reason:\s*/i, "")}
								</dd>
							</div>
							<div className="space-y-1">
								<dt className="text-[13px] font-medium text-gray-900 dark:text-gray-100">Recommended action</dt>
								<dd className="text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
									{gap.recommended_action}
								</dd>
							</div>
						</dl>
					</>
				) : null}
			</div>

			{gap ? (
				<div className="min-w-0 space-y-4 border-t border-gray-100 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 dark:border-white/5">
					<p className="text-[13px] font-medium text-gray-900 dark:text-gray-100">
						Evidence{gap.evidence.length > 1 ? ` (${gap.evidence.length})` : ""}
					</p>
					{gap.evidence.length === 0 ? (
						<p className="text-sm text-gray-500 dark:text-gray-400">No source attached.</p>
					) : (
						gap.evidence.map((ev) => (
							<div key={ev.url + ev.claim} className="min-w-0 space-y-1.5">
								<SourceLink url={ev.url} label={ev.title || domainOf(ev.url)} className="max-sm:min-h-9" />
								<p className="text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">{ev.claim}</p>
								<SourceMeta url={ev.url} collectedAt={ev.collectedAt} />
							</div>
						))
					)}
				</div>
			) : null}
		</article>
	);
}

function RequestLog({ requests }: { requests: PickedOlostepRequest[] }) {
	return (
		<ul className="divide-y divide-gray-100 dark:divide-white/5">
			{requests.map((r, i) => (
				<li
					key={`${r.id}-${i}`}
					className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-0.5 py-2 text-xs sm:grid-cols-[5.5rem_13rem_minmax(0,1fr)_auto]"
				>
					<span className="text-gray-600 dark:text-gray-400">/{r.endpoint}</span>
					<span className="font-mono break-all text-gray-500 dark:text-gray-400">{r.id}</span>
					<span
						className="col-span-2 truncate text-gray-600 sm:col-span-1 dark:text-gray-400"
						title={r.target}
					>
						{shortUrl(r.target)}
					</span>
					<span className="hidden text-gray-500 tabular-nums sm:inline dark:text-gray-400">{fmtDay(r.collectedAt)}</span>
				</li>
			))}
		</ul>
	);
}

export function WhyYouLostClient({ bundle }: { bundle: PickedBundle }) {
	const { business, olostep } = bundle;
	const brandDomain = business.websiteUrl ? domainOf(business.websiteUrl) : "";

	const hasInvestigation = olostep.gapExplanations.length > 0 || olostep.evidence.length > 0;

	if (!hasInvestigation) {
		return (
			<Page>
				<PageIntro
					title="Why you lost"
					summary="Who AI recommends instead of you, and the pages it read to decide."
				/>
				<EmptyResearchState
					kind="investigation"
					businessName={business.id !== "unconfigured" ? business.name : undefined}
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
			for (const n of lostToNames(g.lostTo)) counts.set(n, (counts.get(n) ?? 0) + 1);
		}
		return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
	})();

	const totalAnswers = bundle.aiResults.length;
	const outcomes = questionOutcomes(bundle.aiResults, bundle.queries, business.name);
	const lost = lostQuestions(outcomes);
	const partial = partialQuestions(outcomes);
	const listedIds = new Set([...lost, ...partial].map((o) => o.queryId));
	const gapFor = (queryId: string) => olostep.gapExplanations.find((g) => g.queryId === queryId);
	// Write-ups whose question is not in either list (e.g. no answers collected): kept, shown last.
	const otherGaps = olostep.gapExplanations.filter((g) => !listedIds.has(g.queryId));
	const outcomeFor = (queryId: string) => outcomes.find((o) => o.queryId === queryId);

	const plural = (n: number, one: string, many: string) => `${fmtInt(n)} ${n === 1 ? one : many}`;
	const did = [
		olostep.searchesCount > 0 ? `searched the web ${plural(olostep.searchesCount, "time", "times")}` : null,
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

	return (
		<Page>
			<PageIntro
				eyebrow={isDemo ? "SMASH demo · Olostep investigation" : "Olostep evidence & competitor gap"}
				title="Why you lost"
				summary={finding}
				actions={
					<>
						<Button
							asChild
							variant="outline"
							className={`h-9 rounded-md border border-gray-200 px-3.5 text-sm shadow-none hover:shadow-none sm:h-9 dark:border-white/15 dark:shadow-none ${FOCUS}`}
						>
							<Link href={linkTo("/customer-journey")}>See the customer journey</Link>
						</Button>
						<Button
							asChild
							className={`h-9 rounded-md px-3.5 text-sm shadow-none hover:shadow-none sm:h-9 dark:shadow-none ${FOCUS}`}
						>
							<Link href={linkTo("/fix-kit")}>See what to fix</Link>
						</Button>
					</>
				}
			/>

			<EnginePanel
				eyebrow="Olostep evidence ledger"
				title={`${fmtInt(olostep.scrapesCount)} cited sources investigated`}
				description={howWeKnow}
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

			{lost.length > 0 || partial.length > 0 || otherGaps.length > 0 ? (
				<Section
					title="Questions AI answered without you"
					description={
						lost.length > 0
							? `${business.name} was not recommended in any answer to ${lost.length} of the ${outcomes.length} customer questions. Worst first, with the rivals AI picked instead.`
							: "Who AI picked for each customer question, the likely reason, and what to change. Every reason links to the page Olostep read."
					}
				>
					{lost.length > 0 ? (
						<div className="divide-y divide-gray-100 dark:divide-white/5">
							{lost.map((o) => (
								<QuestionRow key={o.queryId} text={o.text} outcome={o} gap={gapFor(o.queryId)} />
							))}
						</div>
					) : null}
					{partial.length > 0 ? (
						<QuestionGroup
							title="Recommended only some of the time"
							description={`AI recommended ${business.name} in some answers to ${partial.length === 1 ? "this question" : `these ${partial.length} questions`}, but not all.`}
							separated={lost.length > 0}
						>
							{partial.map((o) => (
								<QuestionRow key={o.queryId} text={o.text} outcome={o} gap={gapFor(o.queryId)} />
							))}
						</QuestionGroup>
					) : null}
					{otherGaps.length > 0 ? (
						<QuestionGroup title="Other write-ups" separated={lost.length > 0 || partial.length > 0}>
							{otherGaps.map((g) => (
								<QuestionRow key={g.id} text={g.queryText} outcome={outcomeFor(g.queryId)} gap={g} />
							))}
						</QuestionGroup>
					) : null}
				</Section>
			) : null}

			<Section title="How we know" description={howWeKnow}>
				{olostep.evidence.length > 0 ? (
					<Disclosure summary={`All ${olostep.evidence.length} sources Olostep collected`}>
						<ul className="divide-y divide-gray-100 dark:divide-white/5">
							{olostep.evidence.map((item, idx) => (
								<li key={`${item.sourceUrl}-${idx}`} className="space-y-1.5 py-4 first:pt-1">
									<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
										<SourceLink
											url={item.sourceUrl}
											label={item.title || domainOf(item.sourceUrl)}
											className="max-sm:min-h-9"
										/>
										<span className="text-xs text-gray-500 dark:text-gray-400">
											{item.sourceType.replace(/[-_]/g, " ")}
										</span>
									</div>
									<p className="max-w-[80ch] text-sm leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
										{item.claim}
									</p>
									<SourceMeta url={item.sourceUrl} collectedAt={item.collectedAt} />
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
