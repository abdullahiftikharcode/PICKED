import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";

type AuthPageShellProps = {
	children: ReactNode;
	heading?: string;
	subtitle?: string;
};

const PREVIEW_ROWS = [
	{ engine: "ChatGPT", tiles: ["missed", "picked:1", "missed", "picked:5", "missed", "missed"] },
	{ engine: "Gemini", tiles: ["picked:6", "picked:1", "warn", "picked:5", "missed", "warn"] },
	{ engine: "Perplexity", tiles: ["picked:3", "picked:1", "warn", "warn", "missed", "missed"] },
] as const;

function tileStyle(token: string): string {
	if (token.startsWith("picked:")) return "bg-emerald-500 text-emerald-950 font-semibold";
	if (token === "warn") return "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/30";
	return "bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/30";
}

export function AuthPageShell({
	children,
	heading = "PICKED",
	subtitle,
}: AuthPageShellProps): React.JSX.Element {
	return (
		<div className="min-h-svh bg-stone-50 text-gray-950 dark:bg-neutral-950 dark:text-gray-50">
			<header className="mx-auto flex w-full max-w-[1240px] items-center justify-between px-6 py-5 sm:px-10">
				<Link href="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-white">
					<img src="/logo.png" alt="PICKED" className="size-7 rounded-md object-contain" />
					<span className="font-display text-lg font-semibold tracking-tight">PICKED</span>
				</Link>
				<Link
					href="/demo/overview"
					className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 underline decoration-gray-300 underline-offset-4 transition-colors hover:text-gray-950 hover:decoration-gray-900 dark:text-gray-300 dark:decoration-gray-700 dark:hover:text-white"
				>
					Explore live SMASH demo
					<ArrowRight className="size-3.5" aria-hidden />
				</Link>
			</header>

			<main className="mx-auto grid w-full max-w-[1240px] grid-cols-1 items-start gap-10 px-6 pt-4 pb-16 sm:px-10 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-14 lg:pt-8">
				<section className="w-full space-y-6">
					<div className="space-y-2">
						<h1 className="font-display text-[1.875rem] leading-[1.12] font-semibold tracking-[-0.03em] text-balance text-gray-950 sm:text-[2.25rem] dark:text-gray-50">
							{heading}
						</h1>
						{subtitle ? (
							<p className="max-w-[52ch] text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
								{subtitle}
							</p>
						) : null}
					</div>
					{children}
				</section>

				<aside
					aria-label="What PICKED builds for your business"
					className="hidden rounded-2xl bg-[#090D12] p-8 text-white shadow-[0_24px_60px_-28px_rgba(9,13,18,0.45)] ring-1 ring-white/10 lg:block xl:p-10"
				>
					<div className="space-y-7">
						<div className="space-y-2">
							<h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-white">
								Real evidence from your city, not synthetic SEO guesses
							</h2>
							<p className="max-w-[56ch] text-sm leading-relaxed text-gray-300">
								Built with Olostep and Browser Use. Every workspace runs real buyer queries across ChatGPT, Gemini, and Perplexity, traces cited guides, and walks your website like a first-time visitor.
							</p>
						</div>

						<div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
							<div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
								<div>
									<p className="text-sm font-semibold text-white">SMASH · Gulberg, Lahore</p>
									<p className="text-xs text-gray-400">Sample live workspace included for instant exploration</p>
								</div>
								<span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-400/25 tabular-nums">
									7 of 18 picked
								</span>
							</div>

							<div className="mt-4 space-y-2.5">
								{PREVIEW_ROWS.map((row) => (
									<div key={row.engine} className="flex items-center justify-between gap-4">
										<span className="w-24 text-xs font-medium text-gray-300">{row.engine}</span>
										<div className="grid flex-1 grid-cols-6 gap-2">
											{row.tiles.map((tok, i) => (
												<span
													key={`${row.engine}-${i}`}
													className={`flex h-8 items-center justify-center rounded-md text-xs tabular-nums ${tileStyle(tok)}`}
												>
													{tok.startsWith("picked:") ? `#${tok.split(":")[1]}` : "—"}
												</span>
											))}
										</div>
									</div>
								))}
							</div>
						</div>

						<ul className="space-y-3 text-sm text-gray-200">
							<li className="flex items-start gap-3">
								<span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
									<Check className="size-3.5" aria-hidden />
								</span>
								<span>Side-by-side comparisons on foodpanda.pk and mulk.pk read via Olostep</span>
							</li>
							<li className="flex items-start gap-3">
								<span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
									<Check className="size-3.5" aria-hidden />
								</span>
								<span>Observer-only Browser Use journey catching menu &amp; pop-up friction</span>
							</li>
							<li className="flex items-start gap-3">
								<span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
									<Check className="size-3.5" aria-hidden />
								</span>
								<span>Ready JSON-LD, llms.txt, plain HTML menu, and Roman Urdu WhatsApp alerts</span>
							</li>
						</ul>
					</div>
				</aside>
			</main>
		</div>
	);
}
