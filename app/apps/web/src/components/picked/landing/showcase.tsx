"use client";

import { AnswerStrip, Verdict } from "@/components/picked/primitives";
import type {
	PickedAIResult,
	PickedFixKit,
	PickedJourneyResult,
	PickedPlatformComparison,
} from "@/lib/picked/types";
import { cn } from "@picked/utils";
import {
	AlertCircle,
	ArrowUpRight,
	CheckCircle2,
	Code2,
	Eye,
	FileCode2,
	LayoutDashboard,
	Search,
	Wrench,
	XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const TABS = [
	{
		id: "discovery",
		label: "AI discovery",
		caption: "18 real answers across ChatGPT, Gemini, and Perplexity—every tile links to the exact answer and sources.",
	},
	{
		id: "evidence",
		label: "Why you lost",
		caption: "Olostep reads the cited local directories side by side so you see the exact review and price gap.",
	},
	{
		id: "journey",
		label: "Customer journey",
		caption: "An observer-only Browser Use persona tests your live site and flags where real shoppers get stuck.",
	},
	{
		id: "fixkit",
		label: "AI fix kit",
		caption: "Download ready schema.org JSON-LD, llms.txt, and a JS-free static menu page—or use no-dev quick wins.",
	},
] as const;

type TabId = (typeof TABS)[number]["id"];

export interface LandingShowcaseProps {
	businessName: string;
	locationLabel: string;
	recommendedCount: number;
	totalQueries: number;
	topRivalName: string;
	topRivalCount: number;
	aiResults: PickedAIResult[];
	questionIds: string[];
	questionText: Record<string, string>;
	comparisons: PickedPlatformComparison[];
	journey: PickedJourneyResult | null;
	fixKit: PickedFixKit | null;
}

export function LandingShowcase(props: LandingShowcaseProps) {
	const [tab, setTab] = useState<TabId>("discovery");
	const activeCaption = TABS.find((t) => t.id === tab)?.caption ?? "";

	return (
		<div className="mx-auto max-w-6xl px-5 sm:px-8">
			<div
				role="tablist"
				aria-label="PICKED interactive product tour"
				className="mx-auto flex w-fit flex-wrap justify-center gap-1 rounded-2xl border border-gray-200/80 bg-white/80 p-1 shadow-xs backdrop-blur-xs sm:rounded-full dark:border-white/10 dark:bg-neutral-900/80"
			>
				{TABS.map((t) => (
					<button
						key={t.id}
						type="button"
						role="tab"
						aria-selected={tab === t.id}
						onClick={() => setTab(t.id)}
						className={cn(
							"rounded-full px-4 py-1.5 text-sm transition-all focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none",
							tab === t.id
								? "bg-gray-950 font-medium text-white shadow-sm dark:bg-white dark:text-gray-950"
								: "text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white",
						)}
					>
						{t.label}
					</button>
				))}
			</div>

			{/* Emerald-framed live browser showcase */}
			<div className="relative mt-7 overflow-hidden rounded-[28px] bg-[#064e3b] p-3 shadow-[0_32px_90px_-34px_rgba(6,78,59,0.75)] sm:p-6 lg:p-9">
				<div
					aria-hidden
					className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(167,243,208,0.28)_1.4px,transparent_1.9px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_at_center,transparent_32%,black_88%)]"
				/>
				<div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl dark:bg-neutral-950">
					{/* Window chrome */}
					<div className="flex items-center gap-2 border-b border-gray-200/80 bg-stone-50 px-4 py-2.5 dark:border-white/10 dark:bg-neutral-900">
						<span className="flex gap-1.5" aria-hidden>
							<span className="size-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
							<span className="size-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
							<span className="size-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
						</span>
						<span className="mx-auto rounded-md border border-gray-200/80 bg-white px-3 py-0.5 font-mono text-[11px] text-gray-500 dark:border-white/10 dark:bg-neutral-950 dark:text-gray-400">
							picked / {props.businessName.toLowerCase()} / {tab}
						</span>
					</div>

					<div className="grid min-h-[400px] grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)]">
						<aside
							className="hidden border-r border-gray-200/70 bg-stone-50/70 p-3.5 md:flex md:flex-col md:justify-between dark:border-white/10 dark:bg-neutral-900/60"
							aria-hidden
						>
							<div>
								<div className="flex items-center gap-2 px-2 py-1">
									<img src="/logo.png" alt="" className="size-5 rounded-sm object-contain" />
									<span className="font-display text-sm font-semibold tracking-tight text-gray-950 dark:text-white">
										PICKED
									</span>
								</div>
								<ul className="mt-4 grid gap-1 text-[13px]">
									{[
										{ id: "discovery", icon: LayoutDashboard, label: "Overview" },
										{ id: "evidence", icon: Search, label: "Why you lost" },
										{ id: "journey", icon: Eye, label: "Customer journey" },
										{ id: "fixkit", icon: Wrench, label: "What to fix" },
									].map((item) => {
										const Icon = item.icon;
										const active = item.id === tab;
										return (
											<li key={item.id}>
												<button
													type="button"
													onClick={() => setTab(item.id as TabId)}
													className={cn(
														"flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors",
														active
															? "bg-emerald-50 font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300"
															: "text-gray-600 hover:bg-gray-100/80 dark:text-gray-400 dark:hover:bg-white/5",
													)}
												>
													<Icon className="size-3.5 shrink-0" />
													<span>{item.label}</span>
												</button>
											</li>
										);
									})}
								</ul>
							</div>

							<div className="rounded-xl border border-gray-200/80 bg-white p-2.5 text-[11px] dark:border-white/10 dark:bg-neutral-950">
								<p className="font-medium text-gray-900 dark:text-gray-100">{props.businessName}</p>
								<p className="mt-0.5 text-gray-500 dark:text-gray-400">{props.locationLabel}</p>
							</div>
						</aside>

						<div key={tab} className="min-w-0 animate-fade-up p-5 sm:p-7">
							{tab === "discovery" && <DiscoveryPanel {...props} />}
							{tab === "evidence" && <EvidencePanel {...props} />}
							{tab === "journey" && <JourneyPanel {...props} />}
							{tab === "fixkit" && <FixKitPanel {...props} />}
						</div>
					</div>
				</div>

				<p className="relative mx-auto mt-5 flex w-fit max-w-full items-center gap-2 rounded-full bg-white px-4 py-1.5 text-center text-xs font-medium text-gray-900 shadow-lg sm:text-sm dark:bg-neutral-950 dark:text-gray-100">
					<span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
					<span>{activeCaption}</span>
				</p>
			</div>
		</div>
	);
}

function DiscoveryPanel(props: LandingShowcaseProps) {
	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
				<div>
					<h3 className="text-lg font-semibold text-gray-950 dark:text-gray-50">
						AI recommends {props.businessName} in {props.recommendedCount} of {props.totalQueries} answers
					</h3>
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Top rival {props.topRivalName} was picked in {props.topRivalCount} of {props.totalQueries} answers.
					</p>
				</div>
				<Verdict tone="warn">
					Picked {props.recommendedCount} / {props.totalQueries}
				</Verdict>
			</div>

			<AnswerStrip
				results={props.aiResults}
				questionIds={props.questionIds}
				questionText={props.questionText}
				size="lg"
				showLegend={true}
				hrefFor={(engine, queryId) => `/demo/ai-discovery#answer-${engine}-${queryId}`}
			/>

			<div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-gray-500 dark:text-gray-400">
				<span>Click any tile to jump directly to the full answer &amp; cited URLs.</span>
				<Link
					href="/demo/ai-discovery"
					className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
				>
					Open AI discovery <ArrowUpRight className="size-3.5" />
				</Link>
			</div>
		</div>
	);
}

function EvidencePanel({ comparisons, businessName, fixKit }: LandingShowcaseProps) {
	const top = comparisons.slice(0, 2);
	const crawlChars = fixKit?.ownSite.crawl?.medianChars ?? 212;
	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
				<div>
					<h3 className="text-lg font-semibold text-gray-950 dark:text-gray-50">
						Why rivals outrank {businessName} on cited sources
					</h3>
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Side-by-side snapshots scraped by Olostep from the domains AI cited most.
					</p>
				</div>
				<Verdict tone="bad">Website exposes {crawlChars} chars</Verdict>
			</div>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{top.map((row) => (
					<div
						key={row.domain}
						className="rounded-xl border border-gray-200/80 bg-stone-50/60 p-4 dark:border-white/10 dark:bg-neutral-900"
					>
						<div className="flex items-center justify-between gap-2">
							<span className="font-mono text-sm font-semibold text-gray-950 dark:text-gray-50">
								{row.domain}
							</span>
							<span className="rounded-full bg-white px-2.5 py-0.5 text-xs text-gray-600 ring-1 ring-gray-200 dark:bg-neutral-950 dark:text-gray-300 dark:ring-white/10">
								Cited in {row.aiAnswers ?? row.aiCitations} answers
							</span>
						</div>
						<div className="mt-3 grid grid-cols-2 gap-3 text-sm">
							<div className="rounded-lg bg-white p-3 ring-1 ring-gray-200/70 dark:bg-neutral-950 dark:ring-white/10">
								<p className="text-xs text-gray-500">{row.business.name} (you)</p>
								<p className="mt-1 font-semibold text-gray-950 tabular-nums dark:text-gray-50">
									{row.business.rating ? `${row.business.rating} ★` : "Listed"}
								</p>
								<p className="text-xs text-gray-500">
									{row.business.reviews
										? `${row.business.reviews.toLocaleString("en-US")} reviews`
										: `${row.business.pricesVisible} priced items`}
								</p>
							</div>
							<div className="rounded-lg bg-white p-3 ring-1 ring-emerald-600/25 dark:bg-neutral-950 dark:ring-emerald-400/25">
								<p className="text-xs text-emerald-700 dark:text-emerald-400">{row.competitor.name}</p>
								<p className="mt-1 font-semibold text-gray-950 tabular-nums dark:text-gray-50">
									{row.competitor.rating ? `${row.competitor.rating} ★` : "Listed"}
								</p>
								<p className="text-xs text-gray-500">
									{row.competitor.reviews
										? `${row.competitor.reviews.toLocaleString("en-US")} reviews`
										: `${row.competitor.pricesVisible} priced items`}
								</p>
							</div>
						</div>
					</div>
				))}
			</div>

			<div className="flex justify-end">
				<Link
					href="/demo/why-you-lost"
					className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
				>
					See full Olostep source breakdown <ArrowUpRight className="size-3.5" />
				</Link>
			</div>
		</div>
	);
}

function JourneyPanel({ journey }: LandingShowcaseProps) {
	const steps = journey?.plain?.steps ?? journey?.steps ?? [];
	const friction = journey?.plain?.friction ?? journey?.frictionPoints ?? [];
	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
				<div>
					<h3 className="text-lg font-semibold text-gray-950 dark:text-gray-50">
						Persona: {journey?.personaName ?? "Budget-conscious Lahore student"}
					</h3>
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Goal: {journey?.personaObjective ?? "Find a meal under PKR 2,000 and see how to order."}
					</p>
				</div>
				<Verdict tone={journey?.goalCompleted ? "good" : "bad"}>
					{journey?.goalCompleted ? "Goal completed" : "Blocked before prices"}
				</Verdict>
			</div>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div className="space-y-2.5 rounded-xl border border-gray-200/80 p-4 dark:border-white/10">
					<p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Step-by-step trace</p>
					<ul className="space-y-2 text-sm">
						{steps.slice(0, 4).map((step, i) => {
							const isBlocked = !journey?.goalCompleted && i === Math.min(steps.length, 4) - 1;
							return (
								<li key={step} className="flex items-start gap-2">
									{isBlocked ? (
										<XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
									) : (
										<CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
									)}
									<span className="text-gray-700 dark:text-gray-300">{step}</span>
								</li>
							);
						})}
					</ul>
				</div>

				<div className="space-y-2.5 rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
					<p className="text-xs font-semibold tracking-wide text-rose-700 uppercase dark:text-rose-400">
						Friction observed (read-only)
					</p>
					<ul className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
						{friction.slice(0, 3).map((item) => (
							<li key={item} className="flex items-start gap-2">
								<AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</div>
			</div>

			<div className="flex justify-end">
				<Link
					href="/demo/customer-journey"
					className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
				>
					Inspect customer journey <ArrowUpRight className="size-3.5" />
				</Link>
			</div>
		</div>
	);
}

function FixKitPanel({ fixKit }: LandingShowcaseProps) {
	const files = fixKit?.files ?? [];
	const quickWins = fixKit?.quickWins ?? [];
	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
				<div>
					<h3 className="text-lg font-semibold text-gray-950 dark:text-gray-50">
						{files.length || 3} publish-ready files built from Olostep scrapes
					</h3>
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Fixes invisible JS menus so AI crawlers see every dish and price immediately.
					</p>
				</div>
				<Verdict tone="good">Ready to deploy</Verdict>
			</div>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				{files.map((f) => (
					<div
						key={f.id}
						className="flex flex-col justify-between rounded-xl border border-gray-200/80 bg-stone-50/70 p-4 dark:border-white/10 dark:bg-neutral-900"
					>
						<div>
							<div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
								{f.id === "jsonld" ? <Code2 className="size-4" /> : <FileCode2 className="size-4" />}
								<span className="font-mono text-xs font-semibold">{f.filename}</span>
							</div>
							<p className="mt-2 text-sm font-medium text-gray-950 dark:text-gray-100">{f.title}</p>
							<p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{f.whereToPut}</p>
						</div>
					</div>
				))}
			</div>

			{quickWins.length > 0 ? (
				<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-600/20 bg-emerald-50/60 px-4 py-3 text-xs dark:border-emerald-400/20 dark:bg-emerald-500/10">
					<span className="font-medium text-emerald-900 dark:text-emerald-200">
						Plus {quickWins.length} non-technical listing fixes (&ldquo;No developer needed&rdquo;)
					</span>
					<Link
						href="/demo/fix-kit"
						className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
					>
						Open What to fix <ArrowUpRight className="size-3.5" />
					</Link>
				</div>
			) : null}
		</div>
	);
}
