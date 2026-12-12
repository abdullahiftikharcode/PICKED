"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import type { PickedAIResult, PickedBundle } from "@/lib/picked/types";
import {
	Button,
	Card,
	type PromptGroup,
	PromptResponsesList,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@picked/ui";
import { ArrowRight, CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

const COMP_ALIASES: Record<string, string> = {
	Zoro: "Zoro Burger",
	Brim: "Brim Burgers",
	"Daily Deli": "Daily Deli Co.",
	"Daily Deli Co": "Daily Deli Co.",
	"BRIM Burgers": "Brim Burgers",
};

function normalizeCompetitorLabel(raw: string): string {
	const trimmed = raw.trim();
	return COMP_ALIASES[trimmed] ?? trimmed;
}

const ENGINES: Array<{ id: "chatgpt" | "perplexity" | "gemini"; label: string }> = [
	{ id: "chatgpt", label: "ChatGPT" },
	{ id: "perplexity", label: "Perplexity" },
	{ id: "gemini", label: "Gemini" },
];

function EngineCell({
	result,
}: {
	result?: PickedAIResult;
}) {
	if (!result) {
		return (
			<Link
				href="/monitoring"
				className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-gray-500 hover:border-gray-300 hover:text-gray-800 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-400"
			>
				<MinusCircle className="h-3 w-3" />
				Not connected
			</Link>
		);
	}
	if (result.recommended && result.position) {
		return (
			<span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
				<CheckCircle2 className="h-3.5 w-3.5" />
				#{result.position}
			</span>
		);
	}
	return (
		<span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
			<XCircle className="h-3.5 w-3.5" />
			Not recommended
		</span>
	);
}

export function AIDiscoveryClient({ bundle }: { bundle: PickedBundle }) {
	const { business, queries, aiResults } = bundle;

	const groupedRows = useMemo(() => {
		const byQuery = new Map<
			string,
			{
				queryId: string;
				queryText: string;
				queryCategory: string;
				byEngine: Partial<Record<"chatgpt" | "perplexity" | "gemini", PickedAIResult>>;
				competitors: string[];
			}
		>();

		for (const q of queries) {
			byQuery.set(q.id, {
				queryId: q.id,
				queryText: q.text,
				queryCategory: q.category,
				byEngine: {},
				competitors: [],
			});
		}

		for (const r of aiResults) {
			const entry = byQuery.get(r.queryId) ?? {
				queryId: r.queryId,
				queryText: r.queryText,
				queryCategory: r.queryCategory,
				byEngine: {},
				competitors: [],
			};
			entry.byEngine[r.engine] = r;
			for (const c of r.competitors) {
				const normalized = normalizeCompetitorLabel(c);
				if (normalized && !entry.competitors.includes(normalized)) {
					entry.competitors.push(normalized);
				}
			}
			byQuery.set(r.queryId, entry);
		}

		return Array.from(byQuery.values());
	}, [queries, aiResults]);

	const promptGroups = useMemo<PromptGroup[]>(() => {
		return groupedRows
			.map((row) => ({
				promptId: row.queryId,
				promptText: row.queryText,
				rows: ENGINES.map((e) => row.byEngine[e.id])
					.filter((r): r is PickedAIResult => Boolean(r))
					.map((r) => ({
						id: r.id,
						modelProvider: r.engine,
						promptRunAt: r.collectedAt,
						response: r.rawAnswer,
						isAnalysed: true,
						sources: r.citations.map((c) => ({
							title: c.title || c.domain,
							url: c.url,
						})),
						metrics: {
							geoScore: r.analysis.geoScore.overall,
							sentiment: r.analysis.sentiment.score,
							visibility: r.analysis.presence.visibility,
							position: r.position,
						},
					})),
			}))
			.filter((g) => g.rows.length > 0);
	}, [groupedRows]);

	return (
		<div className="web-page-wide">
			<div className="web-page-wide-inner">
				<div className="ui-stagger space-y-6">
					{aiResults.length === 0 ? (
						<EmptyResearchState
							kind="discovery"
							businessName={
								business.id !== "unconfigured" ? business.name : undefined
							}
						/>
					) : (
						<>
							<Card className="p-6">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Customer-Intent Queries ({groupedRows.length})
								</h2>
								<p className="mt-1 max-w-[65ch] text-xs text-muted-foreground">
									Live rankings and competitors observed for {business.name} across{" "}
									{[business.neighborhood, business.city].filter(Boolean).join(", ") ||
										"local"}{" "}
									customer searches.
								</p>
							</div>
							<Button asChild variant="outline" size="sm" className="shrink-0">
								<Link href="/why-you-lost">
									Investigate Why Competitors Win
									<ArrowRight className="ml-1.5 h-3.5 w-3.5" />
								</Link>
							</Button>
						</div>

						<div className="mt-5 overflow-x-auto rounded-[var(--app-radius)] border border-gray-100 dark:border-gray-800">
							<Table>
								<TableHeader>
									<TableRow className="bg-gray-50/70 dark:bg-neutral-900/50">
										<TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
											Query
										</TableHead>
										{ENGINES.map((eng) => (
											<TableHead
												key={eng.id}
												className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap"
											>
												{eng.label}
											</TableHead>
										))}
										<TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
											Competitors Winning
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{groupedRows.map((row) => (
										<TableRow key={row.queryId} className="align-top">
											<TableCell className="min-w-[260px] max-w-md px-4 py-3.5">
												<span className="inline-block rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-600 dark:bg-neutral-900 dark:text-gray-400">
													{row.queryCategory}
												</span>
												<p className="mt-1.5 whitespace-normal text-sm font-medium text-gray-900 dark:text-gray-100">
													{row.queryText}
												</p>
											</TableCell>

											{ENGINES.map((eng) => (
												<TableCell
													key={eng.id}
													className="px-4 py-3.5 whitespace-nowrap"
												>
													<EngineCell result={row.byEngine[eng.id]} />
												</TableCell>
											))}

											<TableCell className="px-4 py-3.5">
												<div className="flex flex-wrap gap-1.5">
													{row.competitors.length > 0 ? (
														row.competitors.slice(0, 5).map((comp) => (
															<span
																key={comp}
																className="rounded-full border border-gray-200/80 bg-white px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:border-gray-800 dark:bg-neutral-950 dark:text-gray-300"
															>
																{comp}
															</span>
														))
													) : (
														<span className="text-xs text-muted-foreground">
															No competitors parsed
														</span>
													)}
												</div>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</Card>

					{/* Reused PICKED expandable prompt responses list */}
					<PromptResponsesList groups={promptGroups} />
						</>
					)}
				</div>
			</div>
		</div>
	);
}
