"use client";

import { Section } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { FactLabel, PlaceNames, SearchList } from "./answer-detail";
import { engineLabel, engineRank, newSearches } from "./discovery-utils";

/** The web searches each engine ran before answering (Olostep's AI-engine parsers capture them). */
export function SearchTraceCard({
	results,
	businessName,
}: { results: PickedAIResult[]; businessName: string }) {
	const questionOrder = new Map<string, number>();
	for (const r of results)
		if (!questionOrder.has(r.queryId))
			questionOrder.set(r.queryId, questionOrder.size);
	const traces = [...results]
		.sort(
			(a, b) =>
				(questionOrder.get(a.queryId) ?? 0) -
					(questionOrder.get(b.queryId) ?? 0) ||
				engineRank(a.engine) - engineRank(b.engine),
		)
		.map((r) => ({
			id: r.id,
			engine: engineLabel(r.engine),
			question: r.queryText,
			// A trace that only repeats the question tells the owner nothing new.
			searches: newSearches(r.searchTrace, r.queryText),
			places: r.places ?? [],
		}))
		.filter((t) => t.searches.length > 0);
	if (traces.length === 0) return null;

	const GRID = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10";

	return (
		<Section
			padded={false}
			title="What the AI searched before answering"
			description="The web searches the AI ran behind the scenes, captured through Olostep. Rank well for these searches and you are more likely to be in the answer."
		>
			<div
				aria-hidden
				className={`hidden border-t border-stone-200 px-6 py-2.5 text-xs font-medium text-gray-500 sm:px-8 dark:border-white/10 dark:text-gray-400 ${GRID}`}
			>
				<p>Customer question</p>
				<p>What the AI searched, and the map cards it showed</p>
			</div>
			<ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
				{traces.map((t) => (
					<li
						key={t.id}
						className={`space-y-3 px-6 py-5 sm:px-8 md:space-y-0 ${GRID}`}
					>
						<div className="min-w-0">
							<p className="text-xs text-gray-500 dark:text-gray-400">
								{t.engine} was asked
							</p>
							<p className="mt-1 text-sm leading-snug font-medium text-pretty text-gray-950 dark:text-gray-100">
								{t.question}
							</p>
						</div>
						<div className="min-w-0 space-y-3">
							<SearchList searches={t.searches} />
							{t.places.length > 0 ? (
								<div className="space-y-2">
									<FactLabel>Map cards shown</FactLabel>
									<PlaceNames places={t.places} businessName={businessName} />
								</div>
							) : null}
						</div>
					</li>
				))}
			</ul>
		</Section>
	);
}
