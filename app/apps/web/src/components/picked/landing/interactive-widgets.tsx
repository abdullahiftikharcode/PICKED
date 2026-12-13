"use client";

import { domainOf } from "@/components/picked/primitives";
import type { PickedEvidenceItem } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { AlertTriangle, Check, Search, ShieldCheck } from "lucide-react";
import { useState } from "react";

export interface QueryPlanRow {
	engineHint: string;
	question: string;
	badge: string;
	tone: "picked" | "missed" | "sample";
}

const TEMPLATE_PLANS: Record<string, { badgeNote: string; rows: QueryPlanRow[] }> = {
	"Cafe & Bakery · DHA": {
		badgeNote: "onboarding template",
		rows: [
			{ engineHint: "ChatGPT", question: "Best quiet specialty coffee shop in DHA Phase 5 with fast Wi-Fi?", badge: "Discovery", tone: "sample" },
			{ engineHint: "Perplexity", question: "Where to get fresh sourdough and pastries in DHA Lahore?", badge: "Menu intent", tone: "sample" },
			{ engineHint: "Gemini", question: "Affordable brunch spots near DHA Raya under PKR 2,500 per person?", badge: "Price check", tone: "sample" },
			{ engineHint: "All 3 AIs", question: "Does the website show dine-in timing and full menu without JavaScript?", badge: "Crawl check", tone: "sample" },
		],
	},
	"Dental Clinic · Gulberg": {
		badgeNote: "onboarding template",
		rows: [
			{ engineHint: "ChatGPT", question: "Most trusted cosmetic dentist in Gulberg Lahore with transparent pricing?", badge: "Trust intent", tone: "sample" },
			{ engineHint: "Perplexity", question: "Best weekend emergency dental clinic near MM Alam Road?", badge: "Local urgency", tone: "sample" },
			{ engineHint: "Gemini", question: "Compare root canal consultation fees and reviews in Gulberg Lahore", badge: "Comparison", tone: "sample" },
			{ engineHint: "All 3 AIs", question: "Can a new patient book an appointment in under 3 clicks on mobile?", badge: "Journey test", tone: "sample" },
		],
	},
};

export function BuyerQuestions({
	businessName,
	cityLabel,
	liveRows,
}: {
	businessName: string;
	cityLabel: string;
	liveRows: QueryPlanRow[];
}) {
	const liveKey = `${businessName} · ${cityLabel}`;
	const allKeys = [liveKey, ...Object.keys(TEMPLATE_PLANS)];
	const [selected, setSelected] = useState<string>(liveKey);

	const isLive = selected === liveKey;
	const rows = isLive ? liveRows : TEMPLATE_PLANS[selected]?.rows ?? [];
	const metaLabel = isLive ? "live SMASH audit" : TEMPLATE_PLANS[selected]?.badgeNote ?? "template";

	return (
		<div className="mx-auto max-w-3xl">
			<div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_20px_60px_-30px_rgba(3,7,18,0.2)] dark:border-white/10 dark:bg-neutral-900">
				<div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4 dark:border-white/10">
					<Search className="size-4 text-gray-400" />
					<span className="text-[15px] text-gray-900 dark:text-gray-100">
						Customer questions for <span className="font-semibold">{selected}</span>
					</span>
					<span className="ml-auto font-mono text-xs text-gray-400">{metaLabel}</span>
				</div>
				<ul key={selected} className="divide-y divide-gray-100 dark:divide-white/10">
					{rows.map((row, idx) => (
						<li
							key={row.question}
							className="flex animate-fade-up items-center gap-3 px-5 py-3.5 sm:gap-4"
							style={{ animationDelay: `${idx * 45}ms` }}
						>
							<span className="w-20 shrink-0 font-mono text-xs text-gray-500 sm:w-24 dark:text-gray-400">
								{row.engineHint}
							</span>
							<span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-gray-200">
								{row.question}
							</span>
							<span
								className={cn(
									"shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium",
									row.tone === "picked" &&
										"bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300",
									row.tone === "missed" &&
										"bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300",
									row.tone === "sample" &&
										"bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
								)}
							>
								{row.badge}
							</span>
						</li>
					))}
				</ul>
				<div className="border-t border-gray-100 bg-stone-50/70 px-5 py-3 text-xs text-gray-500 dark:border-white/10 dark:bg-neutral-950/60 dark:text-gray-400">
					Queries sound like real local buyers—never generic SEO keywords.
				</div>
			</div>

			<div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
				<span className="text-gray-500 dark:text-gray-400">Switch business:</span>
				{allKeys.map((key) => (
					<button
						key={key}
						type="button"
						onClick={() => setSelected(key)}
						className={cn(
							"rounded-full border px-3.5 py-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none",
							selected === key
								? "border-gray-950 bg-gray-950 font-medium text-white dark:border-white dark:bg-white dark:text-gray-950"
								: "border-gray-200 bg-white text-gray-700 hover:bg-stone-100 dark:border-white/15 dark:bg-neutral-900 dark:text-gray-300 dark:hover:bg-neutral-800",
						)}
					>
						{key}
					</button>
				))}
			</div>
		</div>
	);
}

export function EvidenceCompare({
	businessName,
	topRivalName,
	crawlChars,
	evidence,
}: {
	businessName: string;
	topRivalName: string;
	crawlChars: number;
	evidence: PickedEvidenceItem[];
}) {
	const [mode, setMode] = useState<"generic" | "picked">("picked");
	const topSources = evidence.slice(0, 3);

	return (
		<div className="mx-auto max-w-3xl">
			<div
				role="tablist"
				aria-label="Audit evidence comparison"
				className="mx-auto flex w-fit gap-1 rounded-full border border-gray-200/80 bg-white p-1 shadow-xs dark:border-white/10 dark:bg-neutral-900"
			>
				{(
					[
						["generic", "Generic AI visibility guess"],
						["picked", "PICKED + Olostep evidence"],
					] as const
				).map(([id, label]) => (
					<button
						key={id}
						type="button"
						role="tab"
						aria-selected={mode === id}
						onClick={() => setMode(id)}
						className={cn(
							"rounded-full px-5 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none",
							mode === id
								? "bg-gray-950 font-medium text-white shadow-sm dark:bg-white dark:text-gray-950"
								: "text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white",
						)}
					>
						{label}
					</button>
				))}
			</div>

			<div
				key={mode}
				className="mt-7 animate-fade-up overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_20px_60px_-30px_rgba(3,7,18,0.2)] dark:border-white/10 dark:bg-neutral-900"
			>
				<div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-3.5 text-sm dark:border-white/10">
					<span className="font-medium text-gray-950 dark:text-gray-50">
						Why {topRivalName} outranks {businessName}
					</span>
					{mode === "generic" ? (
						<span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
							<AlertTriangle className="size-4" /> 0 cited URLs · generic guesswork
						</span>
					) : (
						<span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
							<ShieldCheck className="size-4" /> Every claim traced to Olostep
						</span>
					)}
				</div>

				<div className="p-6 text-[15px] leading-relaxed">
					{mode === "generic" ? (
						<>
							<p className="text-gray-700 dark:text-gray-300">
								&ldquo;Try{" "}
								<mark className="rounded bg-amber-100 px-1 text-gray-950 dark:bg-amber-500/20 dark:text-amber-200">
									improving your SEO keywords
								</mark>{" "}
								and posting more on social media so AI assistants recognize your restaurant.&rdquo;
							</p>
							<p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
								Which directory feeds ChatGPT? Can AI even read your menu prices? Without crawling cited sources or testing your checkout path, you are left guessing.
							</p>
						</>
					) : (
						<>
							<p className="text-gray-800 dark:text-gray-200">
								Olostep crawled <span className="font-mono font-semibold">{businessName}</span> and read{" "}
								<mark className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[13px] font-semibold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
									{crawlChars} characters
								</mark>{" "}
								with zero visible menu prices—because prices are trapped behind a JavaScript location modal while third-party guides drive the AI recommendations.
							</p>
							<ul className="mt-5 grid gap-2 text-sm text-gray-600 dark:text-gray-300">
								{topSources.map((ev) => (
									<li key={`${ev.sourceUrl}-${ev.claim}`} className="flex items-start gap-2">
										<Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
										<span>
											<span className="font-medium text-gray-900 dark:text-gray-100">{ev.claim}</span>{" "}
											<a
												href={ev.sourceUrl}
												target="_blank"
												rel="noreferrer"
												className="font-mono text-xs text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
											>
												({domainOf(ev.sourceUrl)})
											</a>
										</span>
									</li>
								))}
							</ul>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
