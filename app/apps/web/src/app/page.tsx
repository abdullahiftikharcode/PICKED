import { AnswerStrip, SourceLink, Verdict } from "@/components/picked/primitives";
import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const WORKFLOW_ROWS = [
	{
		step: "Ask real local buyer questions",
		detail:
			"Queries ChatGPT, Gemini, and Perplexity with customer questions through Olostep's AI-engine parsers, saving ranks, map cards, and the exact searches each assistant ran.",
	},
	{
		step: "Trace why rivals win on cited sites",
		detail:
			"Uses Olostep Map, Search, Answer, Scrape, and Crawl to inspect the guides AI trusts most and compare your listing against your top rival side by side.",
	},
	{
		step: "Walk the website like a hungry buyer",
		detail:
			"Drops an observer-only Browser Use shopper persona onto your live website to uncover pop-ups, hidden prices, and dead ends before a real customer leaves.",
	},
	{
		step: "Generate ready fixes and weekly alerts",
		detail:
			"Compiles JSON-LD schema, llms.txt, and a JS-free HTML menu from scraped listings, exports a mobile Owner's Report, and sends weekly WhatsApp updates in English or Roman Urdu.",
	},
];

export default async function LandingPage() {
	const bundle = loadPickedBundle();
	const session = await getPickedSession();

	const rec = bundle.overview.recommendedCount;
	const total = bundle.overview.totalQueries || bundle.aiResults.length;
	const rival = bundle.overview.topCompetitor;
	const journey = bundle.customerJourneys[0];
	const mulk = bundle.olostep.platformComparisons?.find((c) => c.domain.includes("mulk"));
	const foodpanda = bundle.olostep.platformComparisons?.find((c) => c.domain.includes("foodpanda"));
	const questionText = Object.fromEntries(bundle.queries.map((q) => [q.id, q.text]));
	const questionIds = bundle.queries.map((q) => q.id);

	return (
		<div className="min-h-svh bg-stone-50 text-gray-950 dark:bg-neutral-950 dark:text-gray-50">
			<header className="sticky top-0 z-20 border-b border-gray-200/70 bg-stone-50/90 backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/90">
				<div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-4 px-6 sm:px-10">
					<Link
						href="/"
						className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-white"
					>
						<img src="/logo.png" alt="PICKED" className="size-7 rounded-md object-contain" />
						<span className="font-display text-lg font-semibold tracking-tight">PICKED</span>
					</Link>

					<nav aria-label="Landing navigation" className="flex items-center gap-3 sm:gap-6">
						<Link
							href="/dashboard"
							className="hidden text-sm font-medium text-gray-600 transition-colors hover:text-gray-950 sm:inline-block dark:text-gray-300 dark:hover:text-white"
						>
							Live SMASH demo
						</Link>
						{session ? (
							<Link
								href="/dashboard"
								className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gray-950 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
							>
								Open workspace ({session.name.split(" ")[0]})
								<ArrowRight className="size-3.5" aria-hidden />
							</Link>
						) : (
							<>
								<Link
									href="/login"
									className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-950 dark:text-gray-300 dark:hover:text-white"
								>
									Sign in
								</Link>
								<Link
									href="/signup"
									className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gray-950 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
								>
									Audit your business
									<ArrowRight className="size-3.5" aria-hidden />
								</Link>
							</>
						)}
					</nav>
				</div>
			</header>

			<main className="mx-auto w-full max-w-[1320px] space-y-20 px-6 pt-12 pb-24 sm:px-10 lg:pt-16">
				{/* Asymmetric Editorial Opening */}
				<section className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-14">
					<div className="space-y-7 pt-2">
						<h1 className="font-display text-[2.35rem] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-gray-950 sm:text-[3.1rem] lg:text-[3.5rem] dark:text-gray-50">
							Find out whether AI picks your business or sends buyers to rivals.
						</h1>

						<p className="max-w-[60ch] text-base leading-relaxed text-gray-600 sm:text-[1.0625rem] dark:text-gray-400">
							PICKED asks ChatGPT, Gemini, and Perplexity the questions real local customers ask, uses Olostep to uncover why competitors rank higher, walks your live website as a shopper, and compiles ready-to-publish fixes.
						</p>

						<div className="flex flex-wrap items-center gap-3.5 pt-1">
							<Link
								href={session ? "/monitoring#business-setup" : "/signup"}
								className="inline-flex h-11 items-center gap-2 rounded-xl bg-gray-950 px-5 text-[15px] font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
							>
								Start your business audit
								<ArrowRight className="size-4" aria-hidden />
							</Link>
							<Link
								href="/dashboard"
								className="inline-flex h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-[15px] font-medium text-gray-900 transition-colors hover:bg-stone-100 dark:border-white/15 dark:bg-neutral-900 dark:text-gray-100 dark:hover:bg-neutral-800"
							>
								Explore live SMASH demo
							</Link>
						</div>

						<p className="max-w-[62ch] border-t border-gray-200/80 pt-5 text-sm leading-relaxed text-gray-500 dark:border-white/10 dark:text-gray-400">
							Field-tested with burger restaurant owners in Gulberg, Lahore including SMASH, Zoro Burger, and MEG. No developer sprint or external database required.
						</p>
					</div>

					{/* Live Proof Sheet (actual data from current bundle, never fabricated placeholder metrics) */}
					<div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.22)] sm:p-7 dark:border-white/10 dark:bg-neutral-900">
						<div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
							<div>
								<p className="text-base font-semibold text-gray-950 dark:text-gray-50">
									{bundle.business.name} · {[bundle.business.neighborhood, bundle.business.city].filter(Boolean).join(", ")}
								</p>
								<p className="text-sm text-gray-500 dark:text-gray-400">
									Live audit snapshot across {total} AI answers
								</p>
							</div>
							<Verdict tone="warn">
								Picked {rec} of {total}
							</Verdict>
						</div>

						<div className="mt-5">
							<AnswerStrip
								results={bundle.aiResults}
								questionIds={questionIds}
								questionText={questionText}
								size="lg"
								showLegend={false}
								hrefFor={(engine, queryId) => `/ai-discovery#answer-${engine}-${queryId}`}
							/>
						</div>

						<div className="mt-6 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 dark:border-white/10">
							<div>
								<p className="text-xs text-gray-500 dark:text-gray-400">Top rival in AI answers</p>
								<p className="mt-1 text-base font-semibold text-gray-950 tabular-nums dark:text-gray-50">
									{rival ? `${rival.name} (${rival.recommendedCount} of ${total})` : "Zoro Burger"}
								</p>
								{mulk ? (
									<p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
										{mulk.competitor.reviews?.toLocaleString("en-US")} vs {mulk.business.reviews?.toLocaleString("en-US")} Google reviews on mulk.pk
									</p>
								) : null}
							</div>
							<div>
								<p className="text-xs text-gray-500 dark:text-gray-400">Website shopper test</p>
								<p className="mt-1 text-base font-semibold text-rose-700 dark:text-rose-400">
									{journey && !journey.goalCompleted ? "Blocked before seeing prices" : "Verified"}
								</p>
								{foodpanda ? (
									<p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
										{foodpanda.business.pricesVisible} priced items found via Olostep on Foodpanda
									</p>
								) : null}
							</div>
						</div>

						<div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-sm dark:border-white/10">
							<Link
								href="/why-you-lost"
								className="inline-flex items-center gap-1 font-medium text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900 dark:text-gray-100"
							>
								Inspect Olostep evidence
								<ArrowUpRight className="size-3.5" aria-hidden />
							</Link>
							<Link
								href="/fix-kit"
								className="inline-flex items-center gap-1 font-medium text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white"
							>
								View 3 generated fix files
								<ArrowRight className="size-3.5" aria-hidden />
							</Link>
						</div>
					</div>
				</section>

				{/* Editorial Pipeline Breakdown (no uniform 3-card grid, no decorative numbers) */}
				<section className="border-t border-gray-200/80 pt-14 dark:border-white/10">
					<div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
						<div className="space-y-3">
							<h2 className="font-display text-2xl leading-tight font-semibold tracking-[-0.02em] text-gray-950 sm:text-3xl dark:text-gray-50">
								From missed AI recommendation to published fix
							</h2>
							<p className="max-w-[40ch] text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
								Create an account for your own business or inspect SMASH's complete Gulberg audit straight away.
							</p>
						</div>

						<ul className="divide-y divide-gray-200/80 border-y border-gray-200/80 dark:divide-white/10 dark:border-white/10">
							{WORKFLOW_ROWS.map((item) => (
								<li key={item.step} className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:gap-8">
									<h3 className="text-base font-semibold text-gray-950 dark:text-gray-50">{item.step}</h3>
									<p className="max-w-[64ch] text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
										{item.detail}
									</p>
								</li>
							))}
						</ul>
					</div>
				</section>

				{/* Quiet Closing CTA */}
				<section className="flex flex-col justify-between gap-6 rounded-2xl bg-[#090D12] px-7 py-9 text-white sm:flex-row sm:items-center sm:px-10 sm:py-11">
					<div className="max-w-[58ch] space-y-2">
						<h2 className="font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
							Run PICKED for your own restaurant or local business
						</h2>
						<p className="text-sm leading-relaxed text-gray-300 sm:text-[15px]">
							Sign up to configure your business profile, competitors, and customer questions, or jump directly into the live SMASH workspace.
						</p>
					</div>
					<div className="flex shrink-0 flex-wrap items-center gap-3">
						<Link
							href="/signup"
							className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400"
						>
							Create free account
							<ArrowRight className="size-4" aria-hidden />
						</Link>
						<Link
							href="/api/picked/owner-report?view=1"
							target="_blank"
							className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/20 px-4 text-sm font-medium text-white transition-colors hover:bg-white/10"
						>
							Owner's report sample
							<ArrowUpRight className="size-3.5" aria-hidden />
						</Link>
					</div>
				</section>
			</main>

			<footer className="border-t border-gray-200/80 py-8 dark:border-white/10">
				<div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 text-sm text-gray-500 sm:px-10 dark:text-gray-400">
					<p>PICKED · Powered by Olostep &amp; Browser Use</p>
					<div className="flex flex-wrap items-center gap-5">
						<SourceLink url="https://github.com/abdullahiftikharcode/PICKED" label="GitHub repository" />
						<Link href="/login" className="hover:text-gray-900 dark:hover:text-white">
							Sign in
						</Link>
						<Link href="/dashboard" className="hover:text-gray-900 dark:hover:text-white">
							SMASH dashboard
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}
