import { ChipList, Provenance, Section, SourceLink, Verdict } from "@/components/picked/primitives";
import type { PickedOlostepScrape } from "@/lib/picked/types";
import { fmtDay, fmtInt, sourceReach } from "./compare";

const ALSO_CITED_SHOWN = 6;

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
		.sort((a, b) => (b.aiAnswers ?? 0) - (a.aiAnswers ?? 0) || (b.aiCitations ?? 0) - (a.aiCitations ?? 0));
	if (cited.length === 0) return null;

	const scrapedDomains = new Set(cited.map((s) => s.domain));
	const alsoCited = citedDomains
		.filter((d) => !scrapedDomains.has(d.domain))
		.sort((a, b) => (b.answers ?? 0) - (a.answers ?? 0) || b.citations - a.citations);
	const byAnswers = alsoCited.some((d) => d.answers != null);
	const alsoLabel = (d: { domain: string; citations: number; answers?: number }) =>
		d.answers != null ? `${d.domain} (${d.answers})` : d.domain;
	const alsoShown = alsoCited.slice(0, ALSO_CITED_SHOWN);
	const alsoRest = alsoCited.slice(ALSO_CITED_SHOWN);
	const missing = cited.filter((s) => !s.mentionsBusiness).length;
	const days = [...new Set(cited.map((s) => fmtDay(s.collectedAt)).filter(Boolean))];

	return (
		<Section
			title="Where AI gets its answers"
			description={`The sites ChatGPT, Perplexity and Gemini cited most for these questions, opened and read by Olostep. ${
				missing > 0
					? `${businessName} is missing from ${missing} of ${cited.length}. Those pages are your outreach list.`
					: `${businessName} appears on all ${cited.length}, so AI knows it exists. What matters now is how high these pages rank it.`
			}`}
		>
			<ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				{cited.map((s) => (
					<li
						key={s.url}
						className="flex flex-col justify-between gap-3 rounded-xl border border-gray-100 bg-stone-50/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 dark:border-white/10 dark:bg-white/[0.02]"
					>
						<div className="min-w-0 space-y-1.5">
							<SourceLink
								url={s.url}
								label={s.domain}
								className="text-base font-semibold text-gray-900 max-sm:min-h-9"
							/>
							<p className="text-sm text-gray-600 dark:text-gray-400">
								{sourceReach(s.aiAnswers, s.aiCitations, totalAnswers).text}
							</p>
							{s.competitorsMentioned?.length ? (
								<div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
									<span>Rivals named</span>
									<ChipList items={s.competitorsMentioned} />
								</div>
							) : null}
						</div>
						{s.mentionsBusiness ? (
							<Verdict tone="good" className="self-start sm:self-center">
								Lists {businessName}
							</Verdict>
						) : (
							<Verdict tone="bad" className="self-start sm:self-center">
								{businessName} missing
							</Verdict>
						)}
					</li>
				))}
			</ul>

			<div className="mt-4 space-y-1.5 border-t border-gray-100 pt-4 dark:border-white/5">
				{alsoShown.length > 0 ? (
					<p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
						{byAnswers ? "Other sources AI used, by number of answers: " : "Other sources AI linked: "}
						{alsoShown.map(alsoLabel).join(", ")}
						{alsoRest.length > 0 ? (
							<span title={alsoRest.map(alsoLabel).join(", ")}>
								{" "}
								and {alsoRest.length} more
							</span>
						) : null}
					</p>
				) : null}
				<Provenance>
					Pages read by Olostep{days.length > 0 ? ` on ${days.join(", ")}` : ""}. Answer counts come from
					the {totalAnswers > 0 ? `${fmtInt(totalAnswers)} ` : ""}AI answers on the AI discovery page.
				</Provenance>
			</div>
		</Section>
	);
}
