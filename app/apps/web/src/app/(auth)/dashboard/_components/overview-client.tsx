"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import type { PickedBundle } from "@/lib/picked/types";
import {
	AggregateStatsRow,
	BrandPerceptionCard,
	Button,
	Card,
	CompetitiveLandscape,
	type DashboardCompetitorData,
} from "@picked/ui";
import { ArrowRight, CheckCircle2, ExternalLink, Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

function priorityBadgeClass(priority: "critical" | "high" | "medium"): string {
	if (priority === "critical") {
		return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/60";
	}
	if (priority === "high") {
		return "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/60";
	}
	return "bg-stone-100 text-stone-700 border-stone-200 dark:bg-neutral-900 dark:text-gray-300 dark:border-gray-800";
}

export function OverviewClient({ bundle }: { bundle: PickedBundle }) {
	const { business, overview, competitors, aiResults, olostep, customerJourneys, actions } =
		bundle;

	const brandDomain = useMemo(() => {
		try {
			return new URL(business.websiteUrl).hostname.replace(/^www\./, "");
		} catch {
			return business.websiteUrl;
		}
	}, [business.websiteUrl]);

	const brandStats = useMemo(() => {
		const total = aiResults.length || 1;
		const visAvg = Math.round(
			aiResults.reduce((s, r) => s + (r.analysis?.presence?.visibility ?? 0), 0) /
				total,
		);
		const sentVals = aiResults
			.filter((r) => r.businessMentioned)
			.map((r) => r.analysis?.sentiment?.score ?? 0);
		const sentAvg = sentVals.length
			? Math.round(sentVals.reduce((a, b) => a + b, 0) / sentVals.length)
			: 0;
		const recCount = aiResults.filter((r) => r.recommended).length;
		const mentionedCount = aiResults.filter((r) => r.businessMentioned).length;

		return { visAvg, sentAvg, recCount, mentionedCount };
	}, [aiResults]);

	const competitorTableRows = useMemo<DashboardCompetitorData[]>(() => {
		const brandRow: DashboardCompetitorData = {
			name: business.name,
			domain: brandDomain,
			appearances: brandStats.mentionedCount,
			visibility: brandStats.visAvg,
			avgSentiment: brandStats.sentAvg,
			avgRank: overview.averagePosition,
			recCount: brandStats.recCount,
			isBrand: true,
		};

		const compRows: DashboardCompetitorData[] = competitors.slice(0, 6).map((c) => ({
			name: c.name,
			domain: c.domain || "",
			appearances: c.appearances,
			visibility: c.avgVisibility,
			avgSentiment: c.avgSentiment,
			avgRank: c.avgPosition,
			recCount: c.recommendedCount,
			isBrand: false,
		}));

		return [brandRow, ...compRows];
	}, [business.name, brandDomain, brandStats, overview.averagePosition, competitors]);

	const perception = useMemo(() => {
		const coreClaims = new Set<string>();
		const diffs = new Set<string>();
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
			for (const d of p.differentiators ?? []) diffs.add(d);
		}
		return {
			bestKnownFor,
			pricingPerception: pricing,
			coreClaims: Array.from(coreClaims),
			differentiators: Array.from(diffs),
		};
	}, [aiResults]);

	const topSourceDomain = useMemo(() => {
		for (const res of aiResults) {
			for (const c of res.citations ?? []) {
				if (c.domain) return c.domain.replace(/^www\./, "");
			}
		}
		const firstUrl = olostep.evidence.find((e) => e.sourceType !== "business-site")?.sourceUrl;
		if (!firstUrl) return "--";
		try {
			return new URL(firstUrl).hostname.replace(/^www\./, "");
		} catch {
			return "--";
		}
	}, [aiResults, olostep.evidence]);

	const activeEnginesLabel = useMemo(() => {
		const names: Record<string, string> = {
			chatgpt: "ChatGPT",
			perplexity: "Perplexity",
			gemini: "Gemini",
		};
		const unique = Array.from(new Set(aiResults.map((r) => names[r.engine] ?? r.engine)));
		return unique.join(", ");
	}, [aiResults]);

	const hasResearch =
		aiResults.length > 0 ||
		olostep.evidence.length > 0 ||
		customerJourneys.length > 0;
	const journey = customerJourneys[0];
	const topComp = overview.topCompetitor;
	const journeyHealthLabel = journey
		? journey.goalCompleted
			? "Smooth"
			: `${journey.frictionPoints.length} blocker${journey.frictionPoints.length === 1 ? "" : "s"}`
		: "Not run";

	return (
		<div className="web-page-wide">
			<div className="web-page-wide-inner">
				<div className="ui-stagger space-y-6">
					{/* Top Business Summary Strip */}
					<div className="flex flex-col gap-4 rounded-[var(--app-radius)] border border-gray-100/80 bg-white p-6 shadow-[0_20px_60px_-32px_rgba(15,23,42,0.18)] dark:border-gray-800 dark:bg-neutral-950 sm:flex-row sm:items-center sm:justify-between">
						<div className="space-y-1.5">
							<div className="flex flex-wrap items-center gap-2.5">
								<span className="text-xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
									{business.name}
								</span>
								{(business.neighborhood || business.city) && (
									<span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:bg-neutral-900 dark:text-gray-300">
										{[business.neighborhood, business.city].filter(Boolean).join(", ")}
									</span>
								)}
								{business.websiteUrl && (
									<a
										href={business.websiteUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
									>
										{brandDomain}
										<ExternalLink className="h-3 w-3" />
									</a>
								)}
							</div>
							{hasResearch ? (
								<p className="text-sm text-muted-foreground tabular-nums">
									Recommended in{" "}
									<span className="font-semibold text-gray-900 dark:text-gray-100">
										{overview.recommendedCount} of {overview.totalQueries}
									</span>{" "}
									customer searches
									{activeEnginesLabel ? ` across ${activeEnginesLabel}` : ""}
									{topComp
										? ` · Top competitor: ${topComp.name} (${topComp.sharePct}% share, beat ${business.name} ${topComp.beatTargetCount}×)`
										: ""}
								</p>
							) : (
								<p className="text-sm text-muted-foreground">
									No audit results yet. Configure queries and launch a fresh audit to measure AI visibility.
								</p>
							)}
						</div>

						<div className="flex shrink-0 flex-wrap items-center gap-2.5">
							<Button asChild variant="outline" size="sm">
								<Link href="/ai-discovery">Inspect Queries</Link>
							</Button>
							<Button asChild size="sm">
								<Link href={hasResearch ? "/why-you-lost" : "/monitoring"}>
									{hasResearch ? "Why You Lost" : "Run Audit"}
									<ArrowRight className="ml-1.5 h-3.5 w-3.5" />
								</Link>
							</Button>
						</div>
					</div>

					{!hasResearch ? (
						<EmptyResearchState
							kind="overview"
							businessName={
								business.id !== "unconfigured" ? business.name : undefined
							}
						/>
					) : (
						<>

					{/* Reused PICKED KPI Row */}
					<AggregateStatsRow
						presenceRate={overview.aiVisibilityPct}
						rank={overview.averagePosition}
						topSource={topSourceDomain}
						topCompetitor={topComp?.name ?? "N/A"}
						topCompetitorDomain={topComp?.domain ?? undefined}
					/>

					{/* What's Happening + Customer Journey Snapshot */}
					<div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
						<Card className="flex flex-col justify-between p-6 lg:col-span-2">
							<div>
								<div className="flex items-center gap-2">
									<Sparkles className="h-4 w-4 text-amber-500" />
									<span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										What&apos;s Happening
									</span>
								</div>
								<p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-gray-800 dark:text-gray-200">
									{overview.whatsHappening}
								</p>
							</div>

							<div className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 sm:grid-cols-3">
								<div className="rounded-[var(--app-radius)] bg-stone-50/90 p-3.5 dark:bg-neutral-900/70">
									<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										Queries Tested
									</p>
									<p className="mt-1 text-lg font-semibold text-gray-900 tabular-nums dark:text-gray-100">
										{overview.totalQueries} local intents
									</p>
								</div>
								<div className="rounded-[var(--app-radius)] bg-stone-50/90 p-3.5 dark:bg-neutral-900/70">
									<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										Web Evidence
									</p>
									<p className="mt-1 text-lg font-semibold text-gray-900 tabular-nums dark:text-gray-100">
										{olostep.evidence.length} verified sources
									</p>
								</div>
								<div className="rounded-[var(--app-radius)] bg-stone-50/90 p-3.5 dark:bg-neutral-900/70">
									<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										Website Journey
									</p>
									<p
										className={`mt-1 text-lg font-semibold tabular-nums ${
											journey?.goalCompleted
												? "text-emerald-700 dark:text-emerald-300"
												: "text-amber-700 dark:text-amber-300"
										}`}
									>
										{journeyHealthLabel}
									</p>
								</div>
							</div>
						</Card>

						<Card className="flex flex-col justify-between p-6">
							<div>
								<div className="flex items-center gap-2">
									{journey?.goalCompleted ? (
										<CheckCircle2 className="h-4 w-4 text-emerald-500" />
									) : (
										<TriangleAlert className="h-4 w-4 text-amber-500" />
									)}
									<span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										Customer Journey Health
									</span>
								</div>
								<p className="mt-2.5 text-sm font-semibold text-gray-950 dark:text-gray-50">
									{journey?.personaName ??
										bundle.personas[0]?.name ??
										"Customer walkthrough"}
								</p>
								<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
									{journey?.frictionPoints?.[0] ??
										"No major conversion friction observed."}
								</p>
							</div>
							<div className="mt-5">
								<Button asChild variant="outline" size="sm" className="w-full">
									<Link href="/customer-journey">
										Inspect Simulated Journey
										<ArrowRight className="ml-1.5 h-3.5 w-3.5" />
									</Link>
								</Button>
							</div>
						</Card>
					</div>

					{/* Reused PICKED Competitive Landscape */}
					<CompetitiveLandscape competitors={competitorTableRows} />

					{/* Top 3 Priority Actions + Reused Brand Perception Card */}
					<div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
						<Card className="flex h-full min-w-0 flex-col p-5 lg:p-6">
							<div>
								<h2 className="mt-1 text-base font-semibold leading-none tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Top Recommended Actions
								</h2>
								<p className="mt-2 text-xs text-muted-foreground">
									Prioritized fixes backed by Olostep web evidence and Browser Use simulation.
								</p>
							</div>

							<div className="mt-4 flex flex-1 flex-col gap-3">
								{actions.slice(0, 3).map((action, idx) => (
									<div
										key={action.id}
										className="ui-list-item rounded-[var(--app-radius)] border border-gray-100/80 bg-white p-3.5 dark:border-gray-800 dark:bg-neutral-950"
									>
										<div className="flex items-start justify-between gap-2">
											<span className="text-xs font-semibold text-gray-900 dark:text-gray-100">
												{idx + 1}. {action.title}
											</span>
											<span
												className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${priorityBadgeClass(action.priority)}`}
											>
												{action.priority}
											</span>
										</div>
										<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
											{action.reason}
										</p>
									</div>
								))}
							</div>
						</Card>

						<BrandPerceptionCard
							bestKnownFor={perception.bestKnownFor}
							pricingPerception={perception.pricingPerception}
							coreClaims={perception.coreClaims}
							differentiators={perception.differentiators}
						/>
					</div>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
