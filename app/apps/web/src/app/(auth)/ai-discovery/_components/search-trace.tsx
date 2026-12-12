"use client";

import { Section } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { PlaceNames } from "./answer-detail";
import { engineLabel, engineRank, newSearches } from "./discovery-utils";

/** The web searches each engine ran before answering (Olostep's AI-engine parsers capture them). */
export function SearchTraceCard({ results, businessName }: { results: PickedAIResult[]; businessName: string }) {
	const questionOrder = new Map<string, number>();
	for (const r of results) if (!questionOrder.has(r.queryId)) questionOrder.set(r.queryId, questionOrder.size);
	const traces = [...results]
		.sort(
			(a, b) =>
				(questionOrder.get(a.queryId) ?? 0) - (questionOrder.get(b.queryId) ?? 0) ||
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

	return (
		<Section
			title="What the AI searched before answering"
			description="These are the web searches the AI ran behind the scenes, captured through Olostep. Rank well for these searches and you rank in the answer."
		>
			<ul className="-my-3 divide-y divide-gray-100 dark:divide-white/10">
				{traces.map((t) => (
					<li key={t.id} className="grid gap-2 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] md:gap-10">
						<div className="min-w-0">
							<p className="text-xs font-medium text-gray-500 dark:text-gray-400">{t.engine} was asked</p>
							<p className="mt-0.5 text-sm leading-snug text-pretty text-gray-600 dark:text-gray-400">
								{t.question}
							</p>
						</div>
						<div className="min-w-0 space-y-1.5">
							<p className="text-xs font-medium text-gray-500 md:sr-only dark:text-gray-400">It searched</p>
							{t.searches.map((q) => (
								<p
									key={q}
									className="text-sm leading-snug font-medium text-pretty text-gray-900 dark:text-gray-100"
								>
									&ldquo;{q}&rdquo;
								</p>
							))}
							{t.places.length > 0 ? (
								<p className="pt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
									Map cards shown: <PlaceNames places={t.places} businessName={businessName} />
								</p>
							) : null}
						</div>
					</li>
				))}
			</ul>
		</Section>
	);
}
