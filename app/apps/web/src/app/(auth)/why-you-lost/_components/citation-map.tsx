import {
	ChipList,
	Section,
	SourceLink,
	Verdict,
} from "@/components/picked/primitives";
import type { PickedOlostepScrape } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { fmtDay, fmtInt, sourceReach } from "./compare";

const ALSO_CITED_SHOWN = 6;

const GRID =
	"md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1.2fr)_8.5rem] md:items-center md:gap-x-8";

function pct(value: number, max: number): number {
	if (max <= 0 || value <= 0) return 0;
	return Math.max(2, Math.round((value / max) * 1000) / 10);
}

/** Pages the AI engines cite most, read by Olostep: is the business on them? */
export function CitationMapSection({
	businessName,
	scrapes,
	citedDomains,
	totalAnswers,
}: {
	businessName: string;
	scrapes: PickedOlostepScrape[];
	citedDomains: Array<{ domain: string; citations: number; answers?: number }>;
	totalAnswers: number;
}) {
	const cited = scrapes
		.filter((s) => s.origin === "ai-citation" && !s.error)
		.sort(
			(a, b) =>
				(b.aiAnswers ?? 0) - (a.aiAnswers ?? 0) ||
				(b.aiCitations ?? 0) - (a.aiCitations ?? 0),
		);
	if (cited.length === 0) return null;

	const scrapedDomains = new Set(cited.map((s) => s.domain));
	const alsoCited = citedDomains
		.filter((d) => !scrapedDomains.has(d.domain))
		.sort(
			(a, b) =>
				(b.answers ?? 0) - (a.answers ?? 0) || b.citations - a.citations,
		);
	const byAnswers = alsoCited.some((d) => d.answers != null);
	const alsoLabel = (d: {
		domain: string;
		citations: number;
		answers?: number;
	}) => (d.answers != null ? `${d.domain} (${d.answers})` : d.domain);
	const alsoShown = alsoCited.slice(0, ALSO_CITED_SHOWN);
	const alsoRest = alsoCited.slice(ALSO_CITED_SHOWN);
	const missing = cited.filter((s) => !s.mentionsBusiness).length;
	const days = [
		...new Set(cited.map((s) => fmtDay(s.collectedAt)).filter(Boolean)),
	];

	// Bars are a share of all answers when answer counts exist; otherwise relative to the most-linked site.
	const useAnswers =
		totalAnswers > 0 &&
		cited.every((s) => s.aiAnswers != null && s.aiAnswers <= totalAnswers);
	const maxLinks = Math.max(1, ...cited.map((s) => s.aiCitations ?? 0));

	return (
		<Section
			padded={false}
			title="Where AI gets its answers"
			description={`The sites ChatGPT, Perplexity and Gemini cited most for these questions, opened and read by Olostep. ${
				missing > 0
					? `${businessName} is missing from ${missing} of ${cited.length}. Those pages are your outreach list.`
					: `${businessName} appears on all ${cited.length}, so AI knows it exists. What matters now is how high these pages rank it.`
			}`}
		>
			<div
				aria-hidden
				className={cn(
					"hidden border-t border-stone-200 px-6 py-2.5 text-xs font-medium text-gray-500 sm:px-8 dark:border-white/10 dark:text-gray-400",
					GRID,
				)}
			>
				<p>Site</p>
				<p>{useAnswers ? "AI answers citing it" : "Links in AI answers"}</p>
				<p>Rivals on the page</p>
				<p className="text-right">{businessName}</p>
			</div>
			<ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
				{cited.map((s) => {
					const answers = s.aiAnswers ?? 0;
					const links = s.aiCitations ?? 0;
					const width = useAnswers
						? pct(answers, totalAnswers)
						: pct(links, maxLinks);
					const count = useAnswers
						? `${fmtInt(answers)} of ${fmtInt(totalAnswers)}`
						: fmtInt(links);
					return (
						<li
							key={s.url}
							className={cn("px-6 py-4 sm:px-8 md:min-h-14 md:py-3", GRID)}
						>
							<div className="flex items-center justify-between gap-3 md:contents">
								<div className="min-w-0">
									<SourceLink
										url={s.url}
										label={s.domain}
										className="text-[0.9375rem] font-semibold text-gray-950 max-sm:min-h-9 dark:text-gray-50"
									/>
								</div>
								<div className="shrink-0 md:order-last md:text-right">
									{s.mentionsBusiness ? (
										<Verdict tone="good">Lists {businessName}</Verdict>
									) : (
										<Verdict tone="bad">{businessName} missing</Verdict>
									)}
								</div>
							</div>
							<div className="mt-2 flex items-center gap-3 md:mt-0">
								<div
									aria-hidden
									className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-white/10"
								>
									<div
										className="h-full rounded-full bg-gray-950 dark:bg-white"
										style={{ width: `${width}%` }}
									/>
								</div>
								<p className="w-[4.5rem] shrink-0 text-right text-[0.8125rem] text-gray-600 tabular-nums md:w-14 dark:text-gray-400">
									<span className="sr-only">
										{sourceReach(s.aiAnswers, s.aiCitations, totalAnswers).text}
									</span>
									<span aria-hidden>{count}</span>
								</p>
							</div>
							<div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-2 md:mt-0">
								{s.competitorsMentioned?.length ? (
									<>
										<span className="text-xs text-gray-500 md:sr-only dark:text-gray-400">
											Rivals named
										</span>
										<ChipList items={s.competitorsMentioned} max={3} />
									</>
								) : (
									<span className="text-xs text-gray-500 dark:text-gray-400">
										No rivals named
									</span>
								)}
							</div>
						</li>
					);
				})}
			</ul>

			<div className="space-y-1.5 border-t border-stone-200 px-6 py-4 sm:px-8 dark:border-white/10">
				{alsoShown.length > 0 ? (
					<p className="text-xs leading-relaxed text-gray-600 dark:text-gray-400">
						<span className="font-medium text-gray-700 dark:text-gray-300">
							{byAnswers
								? "Also cited, by number of answers: "
								: "Also linked: "}
						</span>
						{alsoShown.map(alsoLabel).join(", ")}
						{alsoRest.length > 0 ? (
							<span title={alsoRest.map(alsoLabel).join(", ")}>
								{" "}
								and {alsoRest.length} more
							</span>
						) : null}
					</p>
				) : null}
				<p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
					Pages read by Olostep{days.length > 0 ? ` on ${days.join(", ")}` : ""}
					. Answer counts come from the{" "}
					{totalAnswers > 0 ? `${fmtInt(totalAnswers)} ` : ""}AI answers on the
					AI discovery page.
				</p>
			</div>
		</Section>
	);
}
