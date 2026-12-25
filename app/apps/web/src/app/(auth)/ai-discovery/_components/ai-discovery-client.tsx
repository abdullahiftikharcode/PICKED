"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import {
	AnswerStrip,
	PANEL,
	Page,
	PageIntro,
	Stat,
	StatRow,
	buttonClass,
} from "@/components/picked/primitives";
import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
import type { PickedBundle } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import Link from "next/link";
import { useMemo } from "react";
import { OutcomeTile } from "./answer-detail";
import { AskAiLive } from "./ask-ai-live";
import { discoveryFinding, topRival } from "./discovery-utils";
import { type QuestionRow, ResultsMatrix } from "./results-matrix";
import { SearchTraceCard } from "./search-trace";

export function AIDiscoveryClient({ bundle }: { bundle: PickedBundle }) {
	const { isDemo, basePath } = useWorkspaceMode();
	const { business, queries, aiResults } = bundle;
	const olostepCount = aiResults.filter(
		(r) => r.collector === "olostep",
	).length;
	// Every AI app tested times every question: the answers there could have been.
	const enginesTested = new Set([
		...(bundle.overview.enginesTested ?? []),
		...aiResults.map((r) => r.engine),
	]);
	const configured = business.id !== "unconfigured";
	const title = configured
		? `When customers ask AI, does it pick ${business.name}?`
		: "When customers ask AI, does it pick you?";

	const rows = useMemo<QuestionRow[]>(() => {
		const byQuery = new Map<string, QuestionRow>();
		for (const q of queries) {
			byQuery.set(q.id, {
				queryId: q.id,
				queryText: q.text,
				queryCategory: q.category,
				byEngine: {},
			});
		}
		for (const r of aiResults) {
			const entry = byQuery.get(r.queryId) ?? {
				queryId: r.queryId,
				queryText: r.queryText,
				queryCategory: r.queryCategory,
				byEngine: {},
			};
			entry.byEngine[r.engine] = r;
			byQuery.set(r.queryId, entry);
		}
		return Array.from(byQuery.values());
	}, [queries, aiResults]);

	if (aiResults.length === 0) {
		return (
			<Page>
				<PageIntro title={title} />
				<EmptyResearchState
					kind="discovery"
					businessName={configured ? business.name : undefined}
				/>
			</Page>
		);
	}

	const total = aiResults.length;
	const recommended = aiResults.filter((r) => r.recommended).length;
	const mentionedOnly = aiResults.filter(
		(r) => !r.recommended && r.businessMentioned,
	).length;
	const notMentioned = total - recommended - mentionedOnly;
	const rival = topRival(
		aiResults,
		business.name,
		bundle.overview.topCompetitor,
	);
	const of = `of ${total} answers`;
	const questionIds = rows.map((r) => r.queryId);
	const questionText = Object.fromEntries(
		rows.map((r) => [r.queryId, r.queryText]),
	);
	const hrefFor = (engine: string, queryId: string) =>
		`#answer-${engine}-${queryId}`;

	return (
		<Page>
			<PageIntro
				eyebrow={
					isDemo
						? "SMASH demo · ChatGPT, Gemini & Perplexity"
						: "ChatGPT, Gemini & Perplexity"
				}
				title={title}
				summary={discoveryFinding(
					aiResults,
					business.name,
					bundle.overview.topCompetitor,
				)}
				actions={
					<Link
						href={withWorkspaceBase(basePath, "/why-you-lost")}
						className={buttonClass("secondary")}
					>
						See why competitors win
					</Link>
				}
			/>

			<section
				aria-label="Every answer at a glance"
				className={cn(PANEL, "overflow-hidden")}
			>
				<div className="p-6 sm:p-8">
					<StatRow>
						<Stat
							label={`${business.name} recommended`}
							value={recommended}
							hint={of}
						/>
						<Stat
							label="Mentioned, not recommended"
							value={mentionedOnly}
							hint={of}
						/>
						<Stat label="Not mentioned" value={notMentioned} hint={of} />
						{rival ? (
							<Stat
								label={`${rival.name} recommended`}
								value={rival.count}
								hint="The rival AI picks most"
							/>
						) : null}
					</StatRow>
				</div>
				<div className="grid gap-6 border-t border-stone-200 p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-12 dark:border-white/10">
					<div className="min-w-0">
						<AnswerStrip
							className="sm:hidden"
							results={aiResults}
							questionIds={questionIds}
							questionText={questionText}
							size="md"
							showLegend={false}
							hrefFor={hrefFor}
						/>
						<AnswerStrip
							className="hidden sm:block"
							results={aiResults}
							questionIds={questionIds}
							questionText={questionText}
							size="lg"
							showLegend={false}
							hrefFor={hrefFor}
						/>
					</div>
					<div className="min-w-0 space-y-4 lg:border-l lg:border-stone-200 lg:pl-12 dark:lg:border-white/10">
						<p className="max-w-[48ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
							Each square is one AI answer. Columns are the customer questions
							in the table below, in the same order. Select a square to open
							that answer.
						</p>
						<ul className="grid gap-2.5 text-[0.8125rem] text-gray-600 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 dark:text-gray-400">
							<li className="flex items-center gap-2.5">
								<OutcomeTile outcome="recommended" position={1} size="xs" />
								Recommended, number is the rank
							</li>
							<li className="flex items-center gap-2.5">
								<OutcomeTile outcome="mentioned" size="xs" />
								Mentioned, not recommended
							</li>
							<li className="flex items-center gap-2.5">
								<OutcomeTile outcome="missing" size="xs" />
								Not mentioned
							</li>
							<li className="flex items-center gap-2.5">
								<span
									aria-hidden
									className="size-4 shrink-0 rounded-[4px] border border-dashed border-stone-300"
								/>
								No answer collected
							</li>
						</ul>
					</div>
				</div>
			</section>

			<AskAiLive business={business} />

			<ResultsMatrix
				rows={rows}
				results={aiResults}
				businessName={business.name}
				olostepCount={olostepCount}
				expectedCount={enginesTested.size * rows.length}
			/>

			<SearchTraceCard results={aiResults} businessName={business.name} />
		</Page>
	);
}
