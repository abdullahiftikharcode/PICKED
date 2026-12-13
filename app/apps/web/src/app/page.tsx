import { DotOrbit } from "@/components/picked/landing/dot-orbit";
import { EngineGlyph } from "@/components/picked/landing/engine-glyph";
import {
	BuyerQuestions,
	EvidenceCompare,
	type QueryPlanRow,
} from "@/components/picked/landing/interactive-widgets";
import { LandingShowcase } from "@/components/picked/landing/showcase";
import { SourceLink } from "@/components/picked/primitives";
import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import {
	ArrowRight,
	ArrowUpRight,
	Bot,
	Eye,
	Globe,
	Search,
	Wrench,
} from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const AT_A_GLANCE = [
	["3 AI assistants", "ChatGPT, Gemini & Perplexity"],
	["6 Olostep tools", "Map, Search, Scrape, Crawl, Answer, Batch"],
	["Real shopper persona", "Observer-only Browser Use audit"],
	["3 ready fix files", "JSON-LD, llms.txt & static menu"],
	["Weekly WhatsApp", "English & Roman Urdu via WAHA"],
] as const;

const MARQUEE_SOURCES = [
	"ChatGPT Search",
	"Perplexity Citations",
	"Google Gemini",
	"Olostep Maps & Crawl",
	"foodpanda.pk",
	"mulk.pk",
	"lahoreeatery.com",
	"pakscore.pk",
	"Browser Use Persona",
	"Google Reviews",
	"WAHA WhatsApp",
	"Schema.org JSON-LD",
] as const;

const ENGINE_STEPS = [
	{
		icon: Bot,
		badge: "3 AI assistants",
		title: "Ask local buyer questions",
		detail:
			"Sends real neighborhood prompts to ChatGPT, Gemini, and Perplexity via Olostep, keeping ranks, map cards, and cited URLs.",
	},
	{
		icon: Search,
		badge: "Olostep Map & Scrape",
		title: "Explain why rivals rank higher",
		detail:
			"Crawls cited directories and compares your ratings, review volume, and visible menu prices side by side against your top rival.",
	},
	{
		icon: Eye,
		badge: "Observer-only browser",
		title: "Walk your site as a buyer",
		detail:
			"Drops a realistic shopper persona onto your live website to uncover pop-ups, hidden prices, and friction without touching checkout.",
	},
	{
		icon: Wrench,
		badge: "Fix Kit & WAHA",
		title: "Ship files & weekly alerts",
		detail:
			"Generates schema.org JSON-LD, llms.txt, a JS-free menu page, mobile Owner's Report, and English or Roman Urdu WhatsApp alerts.",
	},
] as const;

const FAQ_ITEMS = [
	[
		"How does PICKED check if AI recommends my business?",
		"PICKED generates local customer-intent questions—the exact prompts hungry or high-intent buyers type into ChatGPT, Gemini, and Perplexity—collects full answers with citations via Olostep's AI parsers (and a browser fallback when needed), and extracts every rank and competitor mention.",
	],
	[
		"Does the Browser Use shopper ever place fake orders?",
		"No. The Browser Use persona runs under strict observer-only guardrails. It inspects navigation, menu discovery, location pop-ups, pricing clarity, and ordering calls to action without ever submitting checkouts, forms, or payments.",
	],
	[
		"What makes PICKED different from generic SEO tools?",
		"Generic SEO tools guess keywords without reading what AI assistants actually cite. PICKED uses Olostep Search, Map, Scrape, Crawl, and Answer to trace the exact third-party directories and missing menu text behind every lost AI recommendation.",
	],
	[
		"Can a business owner use the fixes without hiring a developer?",
		"Yes. Every action plan separates developer-ready files (JSON-LD, llms.txt, static HTML menu) from 'No developer needed' quick wins—like claiming a directory listing or closing a Google review gap—with direct listing links and a phone-friendly Owner's Report.",
	],
	[
		"Can I onboard my own restaurant, clinic, or local brand?",
		"Yes. Sign up in seconds, enter your business name, city, competitors, and customer questions in the 2-step onboarding wizard, and trigger a fresh scan directly from your dashboard.",
	],
] as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
	return <p className="text-sm font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">{children}</p>;
}

function TwoTone({ a, b, className }: { a: string; b: string; className?: string }) {
	return (
		<h2
			className={`font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-balance text-gray-950 sm:text-5xl dark:text-gray-50 ${className ?? ""}`}
		>
			{a}
			<br />
			<span className="text-gray-400 dark:text-gray-500">{b}</span>
		</h2>
	);
}

export default async function LandingPage() {
	const bundle = loadPickedBundle();
	const session = await getPickedSession();

	const rec = bundle.overview.recommendedCount;
	const total = bundle.overview.totalQueries || bundle.aiResults.length;
	const rival = bundle.overview.topCompetitor;
	const journey = bundle.customerJourneys[0] ?? null;
	const comparisons = bundle.olostep.platformComparisons ?? [];
	const foodpanda = comparisons.find((c) => c.domain.includes("foodpanda"));
	const crawlChars = bundle.fixKit?.ownSite.crawl?.medianChars ?? 212;
	const scrapedCount = bundle.olostep.scrapes?.length ?? bundle.olostep.scrapesCount;
	const questionText = Object.fromEntries(bundle.queries.map((q) => [q.id, q.text]));
	const questionIds = bundle.queries.map((q) => q.id);

	const liveQueryRows: QueryPlanRow[] = bundle.queries.slice(0, 5).map((q) => {
		const pickedHit = bundle.aiResults.find((r) => r.queryId === q.id && r.recommended);
		const engineLabel = pickedHit
			? pickedHit.engine === "chatgpt"
				? "ChatGPT"
				: pickedHit.engine === "perplexity"
					? "Perplexity"
					: "Gemini"
			: "3 AIs";
		return {
			engineHint: engineLabel,
			question: q.text,
			badge: pickedHit
				? pickedHit.position
					? `Picked #${pickedHit.position}`
					: "Recommended"
				: "Omitted",
			tone: pickedHit ? "picked" : "missed",
		};
	});

	const locationLabel = [bundle.business.neighborhood, bundle.business.city].filter(Boolean).join(", ");
	const primaryCtaHref = session ? "/onboarding" : "/signup";

	return (
		<div className="min-h-dvh overflow-x-clip bg-stone-50 text-gray-950 dark:bg-neutral-950 dark:text-gray-50">
			{/* Sticky Translucent Header */}
			<header className="sticky top-0 z-30 border-b border-gray-200/70 bg-stone-50/85 backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/85">
				<div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
					<Link
						href="/"
						className="flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
					>
						<img src="/logo.png" alt="PICKED" className="size-7 rounded-md object-contain" />
						<span className="font-display text-base font-semibold tracking-tight">PICKED</span>
					</Link>

					<nav aria-label="Landing sections" className="hidden items-center gap-7 text-sm text-gray-600 md:flex dark:text-gray-400">
						<a href="#engine" className="transition-colors hover:text-gray-950 dark:hover:text-white">
							Engine
						</a>
						<a href="#questions" className="transition-colors hover:text-gray-950 dark:hover:text-white">
							Questions
						</a>
						<a href="#evidence" className="transition-colors hover:text-gray-950 dark:hover:text-white">
							Olostep proof
						</a>
						<a href="#faq" className="transition-colors hover:text-gray-950 dark:hover:text-white">
							FAQ
						</a>
					</nav>

					<div className="flex items-center gap-3 sm:gap-4">
						<Link
							href="/demo/overview"
							className="hidden text-sm font-medium text-emerald-700 hover:underline sm:inline-block dark:text-emerald-400"
						>
							Live SMASH demo
						</Link>
						{session ? (
							<Link
								href="/overview"
								className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gray-950 px-4 text-sm font-medium text-white transition-transform hover:bg-gray-800 active:scale-[0.97] dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
							>
								Workspace ({session.name.split(" ")[0]})
								<ArrowRight className="size-3.5" aria-hidden />
							</Link>
						) : (
							<>
								<Link
									href="/login"
									className="text-sm font-medium text-gray-700 hover:text-gray-950 dark:text-gray-300 dark:hover:text-white"
								>
									Sign in
								</Link>
								<Link
									href="/signup"
									className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gray-950 px-4 text-sm font-medium text-white shadow-sm transition-transform hover:bg-gray-800 active:scale-[0.97] dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
								>
									Audit your business
								</Link>
							</>
						)}
					</div>
				</div>
			</header>

			<main>
				{/* Hero with Concentric Dot Orbit + Kinetic Flip Headline */}
				<section className="relative">
					<div
						aria-hidden
						className="pointer-events-none absolute inset-x-0 -top-56 flex justify-center opacity-75 [mask-image:radial-gradient(ellipse_52%_48%_at_50%_50%,transparent_36%,black_58%,transparent_84%)]"
					>
						<DotOrbit className="w-[900px] max-w-none" />
					</div>

					<div className="relative mx-auto max-w-4xl px-5 pt-14 pb-12 text-center sm:px-8 sm:pt-20 sm:pb-14">
						<a
							href="#engine"
							className="surface-engine inline-flex max-w-full items-center gap-2 rounded-full border border-emerald-400/20 py-1.5 pr-3 pl-2.5 text-xs font-medium shadow-[0_10px_26px_-10px_rgba(6,78,59,0.7)] transition-transform focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none active:scale-[0.97]"
						>
							<EngineGlyph />
							<span>Powered by Olostep &amp; Browser Use</span>
							<ArrowRight className="size-3 shrink-0 text-white/60" aria-hidden />
						</a>

						<h1 className="font-display mx-auto mt-6 w-fit text-[min(10.8vw,80px)] leading-[0.98] font-semibold tracking-[-0.045em] text-gray-950 dark:text-gray-50">
							Does AI pick
							<span className="sr-only"> your business, local brand, or storefront</span>
							<span
								aria-hidden="true"
								className="flex justify-center whitespace-nowrap text-gray-400 dark:text-gray-500 [contain:inline-size]"
							>
								your&nbsp;
								<span className="grid shrink-0 justify-items-start text-emerald-700 dark:text-emerald-400">
									{["Business", "Local Brand", "Storefront"].map((word) => (
										<span key={word} className="audience-word">
											{word}?
										</span>
									))}
								</span>
							</span>
						</h1>

						<p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-pretty text-gray-600 sm:text-lg dark:text-gray-400">
							<span className="font-medium text-gray-950 sm:block dark:text-gray-100">
								ChatGPT, Gemini, and Perplexity recommend competitors while your website stays invisible.
							</span>{" "}
							PICKED uses Olostep to trace why rivals win, simulates real customer personas in a read-only browser, and builds ready fixes.
						</p>

						<div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
							<Link
								href={primaryCtaHref}
								className="inline-flex h-11 items-center gap-2 rounded-full bg-gray-950 px-6 text-[15px] font-medium text-white shadow-[0_12px_28px_-10px_rgba(16,185,129,0.45)] transition-transform hover:bg-gray-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none active:scale-[0.97] dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
							>
								Start your business audit
								<ArrowRight className="size-4" aria-hidden />
							</Link>
							<Link
								href="/demo/overview"
								className="inline-flex h-11 items-center gap-2 rounded-full border border-gray-300 bg-white px-5 text-[15px] font-medium text-gray-900 transition-colors hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-white/15 dark:bg-neutral-900 dark:text-gray-100 dark:hover:bg-neutral-800"
							>
								Explore live SMASH demo
							</Link>
						</div>
					</div>
				</section>

				{/* Interactive Showcase Window */}
				<section id="tour" aria-label="Interactive product tour" className="scroll-mt-20 pb-4">
					<LandingShowcase
						businessName={bundle.business.name}
						locationLabel={locationLabel}
						recommendedCount={rec}
						totalQueries={total}
						topRivalName={rival?.name ?? "Zoro Burger"}
						topRivalCount={rival?.recommendedCount ?? 12}
						aiResults={bundle.aiResults}
						questionIds={questionIds}
						questionText={questionText}
						comparisons={comparisons}
						journey={journey}
						fixKit={bundle.fixKit ?? null}
					/>
				</section>

				{/* Feature Strip */}
				<section aria-label="Capabilities at a glance" className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
					<ul className="grid grid-cols-2 border-y border-gray-200/80 sm:grid-cols-3 lg:grid-cols-5 dark:border-white/10">
						{AT_A_GLANCE.map(([title, sub], i) => (
							<li
								key={title}
								className={`px-4 py-6 text-center ${
									i === 4 ? "col-span-2 border-t sm:col-span-1 sm:border-t-0" : ""
								} ${i % 2 ? "border-l" : ""} ${i > 0 ? "lg:border-l" : ""} ${
									i >= 2 && i < 4 ? "border-t sm:border-t-0" : ""
								} ${i === 3 ? "sm:border-l-0 lg:border-l" : ""} border-gray-200/80 dark:border-white/10`}
							>
								<div className="font-medium text-gray-950 dark:text-gray-100">{title}</div>
								<div className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{sub}</div>
							</li>
						))}
					</ul>
				</section>

				{/* Smooth Marquee of Cited Directories & Engines */}
				<section
					aria-label="AI engines and directories inspected"
					className="relative mt-8 mb-20 overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] sm:mb-28"
				>
					<ul className="flex w-max animate-marquee gap-2.5">
						{[...MARQUEE_SOURCES, ...MARQUEE_SOURCES].map((label, i) => (
							<li
								key={`${label}-${i}`}
								aria-hidden={i >= MARQUEE_SOURCES.length}
								className="inline-flex items-center gap-2 rounded-full border border-gray-200/80 bg-white px-4 py-1.5 text-sm whitespace-nowrap text-gray-600 shadow-2xs dark:border-white/10 dark:bg-neutral-900 dark:text-gray-300"
							>
								<span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
								{label}
							</li>
						))}
					</ul>
				</section>

				{/* Dark Olostep Engine Band */}
				<section id="engine" aria-labelledby="engine-heading" className="surface-engine relative scroll-mt-14 overflow-hidden">
					<div
						aria-hidden
						className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[46rem] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/20 blur-[120px]"
					/>
					<div className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
						<div className="text-center">
							<p className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300">
								<EngineGlyph /> The Olostep engine
							</p>
							<h2
								id="engine-heading"
								className="font-display mt-3 text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl"
							>
								How a buyer question
								<br />
								<span className="text-white/45">becomes a published fix.</span>
							</h2>
							<p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-white/70 sm:text-lg">
								Give PICKED your business name, city, and rivals. Olostep queries the AI engines and reads cited directories, while Browser Use walks your live website like a real shopper.
							</p>
						</div>

						<div className="mt-14 grid justify-items-center">
							<div className="flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-medium text-white/90">
								<Globe className="size-4 text-emerald-300" aria-hidden />
								<span>Your business URL &amp; city</span>
							</div>

							<ConnectorDots />

							<ol className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
								{ENGINE_STEPS.map((step, i) => {
									const Icon = step.icon;
									return (
										<li
											key={step.title}
											className="grid min-w-0 grid-rows-[auto_1fr_auto] gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5"
										>
											<span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-200">
												<Icon className="size-3.5" aria-hidden />
												{step.badge}
											</span>
											<div>
												<h3 className="font-medium text-white">{step.title}</h3>
												<p className="mt-1.5 text-sm leading-relaxed text-white/65">{step.detail}</p>
											</div>
											<div aria-hidden className="flex gap-1 pt-1">
												{Array.from({ length: 10 }, (_, dotIdx) => (
													<span
														key={dotIdx}
														className="size-1 animate-dot rounded-full bg-emerald-400/75"
														style={{ animationDelay: `${i * 380 + dotIdx * 85}ms` }}
													/>
												))}
											</div>
										</li>
									);
								})}
							</ol>

							<ConnectorDots />

							<div className="flex w-fit items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 shadow-[0_10px_30px_-8px_rgba(16,185,129,0.75)]">
								<EngineGlyph dot="size-[4px]" tone="white" />
								<span>Fix Kit &amp; Owner&apos;s report ready</span>
							</div>
						</div>

						{/* Live Run Telemetry Card */}
						<div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
							<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
								<p className="text-sm text-white/75">
									Verified telemetry from the live {bundle.business.name} ({locationLabel}) audit
								</p>
								<Link
									href="/demo/overview"
									className="inline-flex items-center gap-1 text-sm font-medium text-emerald-300 hover:text-emerald-200"
								>
									Open full SMASH dashboard <ArrowRight className="size-3.5" aria-hidden />
								</Link>
							</div>
							<dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
								{[
									{ val: String(total), label: "AI answers checked" },
									{ val: String(scrapedCount), label: "Cited pages scraped" },
									{ val: String(crawlChars), label: "Crawlable site chars" },
									{ val: String(foodpanda?.business.pricesVisible ?? 47), label: "Menu prices rescued" },
								].map((stat) => (
									<div key={stat.label} className="grid content-start gap-1">
										<dt className="order-2 text-xs text-white/55">{stat.label}</dt>
										<dd className="font-display order-1 text-3xl leading-none font-bold text-white tabular-nums">
											{stat.val}
										</dd>
									</div>
								))}
							</dl>
						</div>
					</div>
				</section>

				{/* Buyer Questions Explorer */}
				<section id="questions" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 text-center sm:px-8 sm:py-28">
					<Eyebrow>Buyer intent</Eyebrow>
					<TwoTone a="What do customers ask" b="before they find you?" className="mt-3" />
					<p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-gray-600 sm:text-lg dark:text-gray-400">
						PICKED avoids generic SEO keywords and tests the realistic neighborhood questions local shoppers ask across ChatGPT, Gemini, and Perplexity.
					</p>
					<div className="mt-11 text-left">
						<BuyerQuestions
							businessName={bundle.business.name}
							cityLabel={bundle.business.neighborhood ?? bundle.business.city}
							liveRows={liveQueryRows}
						/>
					</div>
				</section>

				{/* Olostep Evidence Comparison Band */}
				<section
					id="evidence"
					className="scroll-mt-20 border-y border-gray-200/80 bg-white dark:border-white/10 dark:bg-neutral-900/40"
				>
					<div className="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8 sm:py-28">
						<Eyebrow>Verified proof</Eyebrow>
						<TwoTone a="See the exact sources" b="behind every lost recommendation." className="mt-3" />
						<p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-gray-600 sm:text-lg dark:text-gray-400">
							Every gap explanation points to real pages scraped by Olostep, pairing review counts and crawlable character checks with direct source URLs.
						</p>
						<div className="mt-11 text-left">
							<EvidenceCompare
								businessName={bundle.business.name}
								topRivalName={rival?.name ?? "Zoro Burger"}
								crawlChars={crawlChars}
								evidence={bundle.olostep.evidence}
							/>
						</div>
					</div>
				</section>

				{/* Editorial Finding Callout */}
				<section aria-label="Real finding from the SMASH audit" className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8 sm:py-24">
					<p className="text-sm text-gray-500 dark:text-gray-400">From the live Gulberg, Lahore audit</p>
					<blockquote className="font-display mt-5 text-2xl leading-snug font-semibold tracking-tight text-balance text-gray-950 sm:text-4xl dark:text-gray-50">
						&ldquo;SMASH&apos;s site exposes just {crawlChars} crawlable characters and hides prices behind a pop-up while mulk.pk and foodpanda.pk shape the AI answers.&rdquo;
					</blockquote>
					<div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-sm">
						<Link
							href="/demo/why-you-lost"
							className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
						>
							Read the Olostep evidence <ArrowUpRight className="size-3.5" aria-hidden />
						</Link>
						<span className="text-gray-300 dark:text-gray-700">·</span>
						<Link
							href="/demo/fix-kit"
							className="inline-flex items-center gap-1 font-medium text-gray-700 hover:underline dark:text-gray-300"
						>
							Inspect the 3 generated fixes <ArrowRight className="size-3.5" aria-hidden />
						</Link>
					</div>
				</section>

				{/* FAQ Accordion */}
				<section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pb-20 sm:px-8 sm:pb-28">
					<h2 className="font-display text-center text-3xl font-semibold tracking-[-0.03em] text-gray-950 sm:text-4xl dark:text-gray-50">
						Frequently asked questions
					</h2>
					<div className="mt-10 divide-y divide-gray-200/80 rounded-2xl border border-gray-200/80 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-neutral-900">
						{FAQ_ITEMS.map(([q, a]) => (
							<details key={q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
								<summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-gray-950 dark:text-gray-100">
									<span>{q}</span>
									<span className="grid size-6 shrink-0 place-items-center rounded-full border border-gray-200 text-gray-500 transition-transform duration-200 group-open:rotate-45 dark:border-white/15 dark:text-gray-400">
										+
									</span>
								</summary>
								<p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{a}</p>
							</details>
						))}
					</div>
				</section>

				{/* Emerald Dot-Matrix Closing CTA */}
				<section className="px-5 pb-20 sm:px-8">
					<div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[#064e3b] px-8 py-16 text-center text-white shadow-[0_32px_80px_-34px_rgba(6,78,59,0.7)] sm:py-20">
						<div
							aria-hidden
							className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(167,243,208,0.28)_1.3px,transparent_1.8px)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_at_center,transparent_28%,black_85%)]"
						/>
						<img
							src="/logo.png"
							alt=""
							aria-hidden
							className="relative mx-auto size-12 rounded-xl object-contain shadow-lg"
						/>
						<h2 className="font-display relative mt-6 text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-5xl">
							Start with your business.
						</h2>
						<p className="relative mx-auto mt-3 max-w-lg text-pretty text-emerald-100/85">
							Create a free account to onboard your business profile, test real buyer questions, and export your AI fix kit.
						</p>
						<div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
							<Link
								href={primaryCtaHref}
								className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-emerald-950 transition-transform hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:scale-[0.97]"
							>
								Create free account
								<ArrowRight className="size-4" aria-hidden />
							</Link>
							<Link
								href="/api/picked/owner-report?view=1"
								target="_blank"
								className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-5 text-[15px] font-medium text-white transition-colors hover:bg-white/15"
							>
								Owner&apos;s report sample
								<ArrowUpRight className="size-3.5" aria-hidden />
							</Link>
						</div>
					</div>
				</section>
			</main>

			<footer className="border-t border-gray-200/80 bg-white py-10 dark:border-white/10 dark:bg-neutral-950">
				<div className="mx-auto grid max-w-6xl gap-8 px-5 text-sm sm:px-8 md:grid-cols-[minmax(0,1fr)_auto]">
					<div>
						<div className="flex items-center gap-2">
							<img src="/logo.png" alt="PICKED" className="size-6 rounded-md object-contain" />
							<span className="font-display text-base font-semibold text-gray-950 dark:text-white">PICKED</span>
						</div>
						<p className="mt-2.5 max-w-sm text-gray-500 dark:text-gray-400">
							Customer-discovery intelligence powered by Olostep, Browser Use, and WAHA.
						</p>
					</div>

					<div className="grid grid-cols-2 gap-x-12 gap-y-2 text-gray-600 dark:text-gray-400">
						<Link href="/demo/overview" className="hover:text-gray-950 dark:hover:text-white">
							SMASH dashboard
						</Link>
						<a href="#engine" className="hover:text-gray-950 dark:hover:text-white">
							Olostep engine
						</a>
						<Link href="/signup" className="hover:text-gray-950 dark:hover:text-white">
							Sign up
						</Link>
						<a href="#questions" className="hover:text-gray-950 dark:hover:text-white">
							Buyer questions
						</a>
						<Link href="/login" className="hover:text-gray-950 dark:hover:text-white">
							Sign in
						</Link>
						<SourceLink url="https://github.com/abdullahiftikharcode/PICKED" label="GitHub repo" />
					</div>
				</div>
			</footer>
		</div>
	);
}

function ConnectorDots() {
	return (
		<div aria-hidden className="grid gap-1.5 py-2.5">
			{[0, 1, 2].map((i) => (
				<span key={i} className="size-1 rounded-full bg-emerald-400/65" />
			))}
		</div>
	);
}
