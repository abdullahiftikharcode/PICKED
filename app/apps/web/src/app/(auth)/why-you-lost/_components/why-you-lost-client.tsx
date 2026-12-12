"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import type { PickedBundle } from "@/lib/picked/types";
import { Button, Card } from "@picked/ui";
import { formatDate } from "@picked/utils";
import { ArrowRight, ExternalLink, Globe2, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";

function DomainFavicon({ url }: { url: string }) {
	const hostname = (() => {
		try {
			return new URL(url).hostname;
		} catch {
			return "";
		}
	})();
	return (
		<span
			title={hostname}
			className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-stone-100 text-[9px] font-bold uppercase text-gray-600 dark:bg-neutral-800 dark:text-gray-300"
		>
			{hostname ? hostname.replace(/^www\./, "").charAt(0) : <Globe2 className="h-3 w-3" />}
		</span>
	);
}

export function WhyYouLostClient({ bundle }: { bundle: PickedBundle }) {
	const { business, olostep } = bundle;
	const brandDomain = (() => {
		try {
			return new URL(business.websiteUrl).hostname.replace(/^www\./, "");
		} catch {
			return business.websiteUrl;
		}
	})();
	const areaLabel =
		[business.neighborhood, business.city].filter(Boolean).join(", ") || "Local";

	const hasInvestigation =
		olostep.gapExplanations.length > 0 || olostep.evidence.length > 0;

	return (
		<div className="web-page-wide">
			<div className="web-page-wide-inner">
				<div className="ui-stagger space-y-6">
					{!hasInvestigation ? (
						<EmptyResearchState
							kind="investigation"
							businessName={
								business.id !== "unconfigured" ? business.name : undefined
							}
						/>
					) : (
						<>
							{/* Olostep Investigation Header Strip */}
					<Card className="p-6">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<div className="flex items-center gap-2">
									<Search className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
									<span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
										Olostep Live Web Investigation
									</span>
								</div>
								<h2 className="mt-1.5 text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Why Competitors Outrank {business.name}
								</h2>
								<p className="mt-1 max-w-[65ch] text-xs text-muted-foreground">
									Every explanation below is grounded in live pages discovered and inspected via Olostep.
								</p>
							</div>
							<Button asChild size="sm" className="shrink-0">
								<Link href="/customer-journey">
									Inspect Customer Journey
									<ArrowRight className="ml-1.5 h-3.5 w-3.5" />
								</Link>
							</Button>
						</div>

						<div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
							<div className="rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3.5 dark:border-gray-800 dark:bg-neutral-900/60">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
									Site Crawl
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
									{olostep.map?.urlsCount ?? 0} URLs
								</p>
								<p className="truncate text-[11px] text-muted-foreground">
									on {brandDomain}
								</p>
							</div>
							<div className="rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3.5 dark:border-gray-800 dark:bg-neutral-900/60">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
									Web Searches
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
									{olostep.searchesCount} queries
								</p>
								<p className="truncate text-[11px] text-muted-foreground">
									{areaLabel} web presence
								</p>
							</div>
							<div className="rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3.5 dark:border-gray-800 dark:bg-neutral-900/60">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
									Scraped Pages
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
									{olostep.scrapesCount} pages
								</p>
								<p className="text-[11px] text-muted-foreground">
									guides, directories, menus
								</p>
							</div>
							<div className="rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3.5 dark:border-gray-800 dark:bg-neutral-900/60">
								<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
									Verified Sources
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
									{olostep.evidence.length} items
								</p>
								<p className="text-[11px] text-muted-foreground">
									with URL + timestamp
								</p>
							</div>
						</div>
					</Card>

					{/* Gap Cards: YOU LOST TO / QUERY / LIKELY REASON */}
					<div className="space-y-4">
						{olostep.gapExplanations.map((gap) => (
							<Card key={gap.id} className="p-5 lg:p-6">
								<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
									<div className="space-y-3 lg:col-span-7">
										<div className="flex flex-wrap items-center gap-1.5">
											<span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
												You Lost To
											</span>
											{gap.lostTo
												.split(",")
												.map((s) => s.trim())
												.filter(Boolean)
												.map((comp) => (
													<span
														key={comp}
														className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
													>
														{comp}
													</span>
												))}
										</div>

										<div>
											<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
												Query
											</p>
											<p className="mt-1 text-sm font-semibold text-gray-950 dark:text-gray-50">
												&ldquo;{gap.queryText}&rdquo;
											</p>
										</div>

										<p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
											{gap.problem}
										</p>

										<div className="rounded-[var(--app-radius)] border border-amber-200/70 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
											<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-800 dark:text-amber-300">
												Likely Reason
											</p>
											<p className="mt-1 text-xs leading-relaxed text-gray-800 dark:text-gray-200">
												{gap.interpretation.replace(/^likely reason:\s*/i, "")}
											</p>
										</div>

										<div className="rounded-[var(--app-radius)] border border-emerald-200/70 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
											<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-800 dark:text-emerald-300">
												Recommended Action
											</p>
											<p className="mt-1 text-xs leading-relaxed text-gray-800 dark:text-gray-200">
												{gap.recommended_action}
											</p>
										</div>
									</div>

									<div className="space-y-2.5 lg:col-span-5">
										<p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
											Olostep Evidence Sources
										</p>
										{gap.evidence.map((ev) => (
											<a
												key={ev.url + ev.claim}
												href={ev.url}
												target="_blank"
												rel="noreferrer"
												className="ui-list-item block rounded-[var(--app-radius)] border border-gray-200/80 bg-white p-3.5 hover:border-gray-300 dark:border-gray-800 dark:bg-neutral-950"
											>
												<div className="flex items-center justify-between gap-2">
													<div className="flex items-center gap-2 min-w-0">
														<DomainFavicon url={ev.url} />
														<span className="truncate text-xs font-semibold text-gray-900 dark:text-gray-100">
															{ev.title || ev.url}
														</span>
													</div>
													<ExternalLink className="h-3.5 w-3.5 shrink-0 text-gray-400" />
												</div>
												<p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
													{ev.claim}
												</p>
												<p className="mt-2 truncate text-[10px] text-muted-foreground">
													{ev.url} · {formatDate(ev.collectedAt)}
												</p>
											</a>
										))}
									</div>
								</div>
							</Card>
						))}
					</div>

					{/* Full Olostep Evidence Ledger */}
					<Card className="p-5 lg:p-6">
						<div className="flex items-center gap-2">
							<ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
							<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
								Collected Web Evidence Ledger ({olostep.evidence.length})
							</h2>
						</div>
						<p className="mt-1 text-xs text-muted-foreground">
							All third-party directories, food guides, community discussions, and business pages inspected by Olostep.
						</p>

						<div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
							{olostep.evidence.map((item, idx) => (
								<a
									key={`${item.sourceUrl}-${idx}`}
									href={item.sourceUrl}
									target="_blank"
									rel="noreferrer"
									className="ui-list-item flex flex-col justify-between rounded-[var(--app-radius)] border border-gray-100/80 bg-white p-4 dark:border-gray-800 dark:bg-neutral-950"
								>
									<div>
										<div className="flex items-center justify-between gap-2">
											<div className="flex items-center gap-2 min-w-0">
												<DomainFavicon url={item.sourceUrl} />
												<span className="truncate text-xs font-semibold text-gray-900 dark:text-gray-100">
													{item.title || item.sourceUrl}
												</span>
											</div>
											<span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium uppercase text-gray-600 dark:bg-neutral-900 dark:text-gray-400">
												{item.sourceType}
											</span>
										</div>
										<p className="mt-2 text-xs leading-relaxed text-gray-700 dark:text-gray-300">
											{item.claim}
										</p>
									</div>

									<div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-2 text-[10px] text-muted-foreground dark:border-gray-800">
										<span className="truncate">{item.sourceUrl}</span>
										<ExternalLink className="h-3 w-3 shrink-0" />
									</div>
								</a>
							))}
						</div>
					</Card>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
