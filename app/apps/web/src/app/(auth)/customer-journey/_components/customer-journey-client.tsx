"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import type { PickedBundle } from "@/lib/picked/types";
import { Card } from "@picked/ui";
import { formatDate } from "@picked/utils";
import {
	CheckCircle2,
	ExternalLink,
	ListChecks,
	MousePointerClick,
	ShieldCheck,
	TriangleAlert,
	User2,
	XCircle,
} from "lucide-react";

function priorityBadge(priority: "critical" | "high" | "medium") {
	if (priority === "critical") {
		return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300";
	}
	if (priority === "high") {
		return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
	}
	return "border-stone-200 bg-stone-100 text-stone-700 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-300";
}

export function CustomerJourneyClient({ bundle }: { bundle: PickedBundle }) {
	const { business, customerJourneys, actions } = bundle;
	const journey = customerJourneys[0];

	if (!journey) {
		return (
			<div className="web-page-wide">
				<div className="web-page-wide-inner">
					<EmptyResearchState
						kind="journey"
						businessName={
							business.id !== "unconfigured" ? business.name : undefined
						}
					/>
				</div>
			</div>
		);
	}

	const discoveredEntries = Object.entries(journey.discoveredInformation ?? {});

	return (
		<div className="web-page-wide">
			<div className="web-page-wide-inner">
				<div className="ui-stagger space-y-5 sm:space-y-6">
					{/* Persona Header Card */}
					<Card className="p-5 lg:p-6">
						<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
							<div className="space-y-2">
								<div className="flex flex-wrap items-center gap-2">
									<span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-gray-800 dark:bg-neutral-900 dark:text-gray-200">
										<User2 className="h-3.5 w-3.5" />
										Persona: {journey.personaName}
									</span>
									<span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
										<ShieldCheck className="h-3.5 w-3.5" />
										Observer-only browser simulation
										{journey.stepCount != null &&
											` · ${journey.stepCount} steps`}
										{journey.durationSeconds != null &&
											` · ${journey.durationSeconds}s`}
									</span>
								</div>

								<h2 className="text-base font-semibold tracking-tight text-gray-950 sm:text-lg dark:text-gray-50">
									Goal: {journey.personaObjective}
								</h2>

								<p className="text-xs text-muted-foreground">
									Target site:{" "}
									<a
										href={journey.websiteUrl}
										target="_blank"
										rel="noreferrer"
										className="underline hover:text-gray-900 dark:hover:text-gray-100"
									>
										{journey.websiteUrl}
									</a>{" "}
									· Run at {formatDate(journey.collectedAt)}
								</p>
							</div>

							<div className="shrink-0 rounded-[var(--app-radius)] border border-amber-200/80 bg-amber-50/70 px-4 py-3 dark:border-amber-900/50 dark:bg-amber-950/20">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-800 dark:text-amber-300">
									Primary CTA Seen
								</p>
								<p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
									<MousePointerClick className="h-4 w-4 text-amber-600" />
									{journey.ctaFound || "None"}
								</p>
							</div>
						</div>
					</Card>

					{/* Simulated Journey Checklist + Friction */}
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						<Card className="p-5 lg:p-6">
							<div className="flex items-center gap-2">
								<ListChecks className="h-4 w-4 text-gray-600 dark:text-gray-300" />
								<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Simulated Journey Observations
								</h2>
							</div>
							<p className="mt-1 text-xs text-muted-foreground">
								Step-by-step path observed on {business.name}&apos;s live website.
							</p>

							<ul className="mt-4 space-y-2.5">
								{journey.steps.map((step) => (
									<li
										key={step}
										className="ui-list-item flex items-start gap-2.5 rounded-[var(--app-radius)] border border-gray-100 bg-white px-3.5 py-2.5 text-xs leading-relaxed dark:border-gray-800 dark:bg-neutral-950"
									>
										<CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
										<span className="text-gray-800 dark:text-gray-200">{step}</span>
									</li>
								))}
								{journey.frictionPoints.map((fp) => (
									<li
										key={fp}
										className="ui-list-item flex items-start gap-2.5 rounded-[var(--app-radius)] border border-rose-200/80 bg-rose-50/50 px-3.5 py-2.5 text-xs leading-relaxed dark:border-rose-900/50 dark:bg-rose-950/20"
									>
										<XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
										<span className="font-medium text-rose-900 dark:text-rose-200">
											{fp}
										</span>
									</li>
								))}
								{journey.missingInformation.map((mi) => (
									<li
										key={mi}
										className="ui-list-item flex items-start gap-2.5 rounded-[var(--app-radius)] border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 text-xs leading-relaxed dark:border-amber-900/50 dark:bg-amber-950/20"
									>
										<TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
										<span className="text-amber-950 dark:text-amber-200">
											Missing / buried: {mi}
										</span>
									</li>
								))}
							</ul>
						</Card>

						<Card className="flex flex-col justify-between p-5 lg:p-6">
							<div>
								<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Customer Friction & Discovered Facts
								</h2>
								<p className="mt-1 text-xs text-muted-foreground">
									What the simulated shopper found and where they experienced friction on the live site.
								</p>

								<div className="mt-4 space-y-2.5">
									{discoveredEntries.map(([key, value]) => (
										<div
											key={key}
											className="rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3 dark:border-gray-800 dark:bg-neutral-900/60"
										>
											<p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
												{key.replace(/([A-Z])/g, " $1")}
											</p>
											<p className="mt-1 text-xs text-gray-800 dark:text-gray-200">
												{String(value)}
											</p>
										</div>
									))}
								</div>
							</div>

							<div className="mt-4 rounded-[var(--app-radius)] border border-gray-200/80 bg-white p-3.5 dark:border-gray-800 dark:bg-neutral-950">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
									Browser Agent Verdict
								</p>
								<p className="mt-1 text-xs leading-relaxed text-gray-800 dark:text-gray-200">
									{journey.finalRecommendation}
								</p>
							</div>
						</Card>
					</div>

					{/* Priority Fixes */}
					<Card className="p-5 lg:p-6">
						<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
							Priority Fixes ({actions.length})
						</h2>
						<p className="mt-1 text-xs text-muted-foreground">
							Complete prioritized action plan combining AI discovery, Olostep investigation, and website customer journey friction.
						</p>

						<div className="mt-4 space-y-3">
							{actions.map((action, idx) => (
								<div
									key={action.id}
									className="ui-list-item rounded-[var(--app-radius)] border border-gray-100/80 bg-white p-4 dark:border-gray-800 dark:bg-neutral-950"
								>
									<div className="flex flex-wrap items-start justify-between gap-2">
										<p className="text-sm font-semibold text-gray-950 dark:text-gray-50">
											{idx + 1}. {action.title}
										</p>
										<span
											className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${priorityBadge(action.priority)}`}
										>
											{action.priority}
										</span>
									</div>
									<p className="mt-2 text-xs leading-relaxed text-gray-700 dark:text-gray-300">
										{action.reason}
									</p>
									<p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
										Expected impact: {action.expectedImpact}
									</p>
									{action.evidence.length > 0 && (
										<div className="mt-2.5 flex flex-wrap gap-2">
											{action.evidence.map((ev) => (
												<a
													key={ev.sourceUrl}
													href={ev.sourceUrl}
													target="_blank"
													rel="noreferrer"
													className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-stone-50 px-2.5 py-0.5 text-[11px] text-gray-600 hover:text-gray-950 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-300"
												>
													<span>{ev.sourceUrl}</span>
													<ExternalLink className="h-3 w-3" />
												</a>
											))}
										</div>
									)}
								</div>
							))}
						</div>
					</Card>
				</div>
			</div>
		</div>
	);
}
