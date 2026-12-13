"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import { AnswerStrip, Page, PageIntro } from "@/components/picked/primitives";
import { useWorkspaceMode, withWorkspaceBase } from "@/components/picked/workspace-mode";
import type { PickedBundle } from "@/lib/picked/types";
import Link from "next/link";
import { useMemo } from "react";
import { AskAiLive } from "./ask-ai-live";
import { discoveryFinding } from "./discovery-utils";
import { type QuestionRow, ResultsMatrix } from "./results-matrix";
import { SearchTraceCard } from "./search-trace";

export function AIDiscoveryClient({ bundle }: { bundle: PickedBundle }) {
	const { isDemo, basePath } = useWorkspaceMode();
	const { business, queries, aiResults } = bundle;
	const olostepCount = aiResults.filter((r) => r.collector === "olostep").length;
	// Every AI app tested times every question: the answers there could have been.
	const enginesTested = new Set([...(bundle.overview.enginesTested ?? []), ...aiResults.map((r) => r.engine)]);
	const configured = business.id !== "unconfigured";
	const title = configured
		? `When customers ask AI, does it pick ${business.name}?`
		: "When customers ask AI, does it pick you?";

	const rows = useMemo<QuestionRow[]>(() => {
		const byQuery = new Map<string, QuestionRow>();
		for (const q of queries) {
			byQuery.set(q.id, { queryId: q.id, queryText: q.text, queryCategory: q.category, byEngine: {} });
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
				<EmptyResearchState kind="discovery" businessName={configured ? business.name : undefined} />
			</Page>
		);
	}

	return (
		<Page>
			<div className="space-y-6">
				<PageIntro
					eyebrow={isDemo ? "SMASH demo · ChatGPT, Gemini & Perplexity" : "ChatGPT, Gemini & Perplexity"}
					title={title}
					summary={
						<span className="block text-balance">
							{discoveryFinding(aiResults, business.name, bundle.overview.topCompetitor)}
						</span>
					}
					actions={
						<Link
							href={withWorkspaceBase(basePath, "/why-you-lost")}
							className="inline-flex min-h-9 items-center rounded-sm text-sm font-medium text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white dark:text-gray-100 dark:decoration-gray-600 dark:hover:decoration-gray-100"
						>
							See why competitors win
						</Link>
					}
				/>
				<AnswerStrip
					results={aiResults}
					questionIds={rows.map((r) => r.queryId)}
					questionText={Object.fromEntries(rows.map((r) => [r.queryId, r.queryText]))}
					size="md"
					hrefFor={(engine, queryId) => `#answer-${engine}-${queryId}`}
				/>
			</div>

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
