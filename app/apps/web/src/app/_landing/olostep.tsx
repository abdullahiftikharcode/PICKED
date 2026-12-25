import type { LandingData } from "./data";
import { Container, FOCUS_ON_INK, Section, SectionHead, cx } from "./ui";

function joinAnd(items: string[]): string {
	if (items.length < 2) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function plural(n: number, one: string, many = `${one}s`): string {
	return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

const ENDPOINT_NAME: Record<string, string> = {
	maps: "Maps",
	searches: "Search",
	answers: "Answer",
	scrapes: "Scrape",
	crawls: "Crawl",
	batches: "Batch",
};

export function OlostepBand({ data }: { data: LandingData }) {
	const { olostep, website, stats, business, rival } = data;
	const count = (endpoint: string) => olostep.byEndpoint[endpoint] ?? 0;
	const engines = joinAnd(data.engines.map((e) => e.label));
	const listings = joinAnd(
		[...data.comparisons]
			.sort((a, b) => a.domain.localeCompare(b.domain))
			.map((c) => c.domain),
	);

	const uses: Array<{ name: string; result: string }> = [
		{
			name: "AI-engine parsers",
			result: `Asked ${engines} each question and kept the answer with its cited sources and map cards. ${stats.viaOlostep} of the ${stats.total} answers came this way.`,
		},
		{
			name: "Maps",
			result: `Found ${plural(website.productPages, "product page")} on ${business.websiteHost}.`,
		},
		{
			name: "Search",
			result: `Ran ${plural(count("searches"), "search", "searches")} for rivals in ${business.area || business.city} and the food guides that list them.`,
		},
		{
			name: "Scrape",
			result: `Read ${plural(count("scrapes"), "page")}, including the ${listings} listings of ${business.name} and ${rival.name}.`,
		},
		{
			name: "Crawl",
			result: `Read the website the way an AI crawler does: ${plural(website.crawlPagesRead, "page")}, ${plural(website.crawlChars, "character")}.`,
		},
		{
			name: "Answer",
			result: `Gave ${plural(count("answers"), "researched answer")}, with sources, on why the rivals get recommended.`,
		},
		{
			name: "Batch",
			result:
				"Sent the Gemini and Perplexity questions in batches. Olostep does not charge for failed items, so PICKED sends them again.",
		},
	];

	return (
		<Section
			id="olostep"
			tone="ink"
			labelledBy="olostep-title"
			className="relative isolate overflow-hidden"
		>
			<div
				aria-hidden
				className="landing-ink-grid -z-10 pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_70%_at_78%_55%,#000_15%,transparent_80%)]"
			/>
			<Container>
				<SectionHead
					id="olostep-title"
					tone="ink"
					title="Olostep does the asking and the reading."
					lede="It does two jobs in PICKED. It asks the AI apps your customers' questions, then reads the web to explain the answers. Without it, the agent has nothing to work on."
				/>

				<div className="mt-14 grid gap-14 sm:mt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
					<dl className="divide-y divide-white/10 border-white/10 border-y">
						{uses.map((u) => (
							<div
								key={u.name}
								className="grid gap-1 py-5 sm:grid-cols-[10.5rem_minmax(0,1fr)] sm:gap-6"
							>
								<dt className="font-medium text-[15px] text-white leading-relaxed">
									{u.name}
								</dt>
								<dd className="text-pretty text-[15px] text-gray-400 tabular-nums leading-relaxed">
									{u.result}
								</dd>
							</div>
						))}
					</dl>

					<div>
						<div className="rounded-2xl bg-white/[0.03] ring-1 ring-white/10">
							<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-white/10 border-b px-5 py-4 sm:px-6">
								<h3 className="font-medium text-[15px] text-white">
									Request log
								</h3>
								<p className="text-gray-400 text-sm">
									Sample from the {business.name} run
								</p>
							</div>
							<ol>
								{olostep.sampleIds.map((r) => (
									<li
										key={r.id}
										className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-4 border-white/10 border-b px-5 py-4 sm:px-6"
									>
										<span className="font-medium text-sm text-white leading-6">
											{ENDPOINT_NAME[r.endpoint] ?? r.endpoint}
										</span>
										<div className="min-w-0">
											<p className="font-mono text-[13px] text-gray-300 leading-6">
												{r.id}
											</p>
											<p
												className="truncate text-gray-400 text-sm"
												title={r.target}
											>
												{r.target}
											</p>
										</div>
									</li>
								))}
							</ol>
							<p className="px-5 py-4 text-gray-400 text-sm leading-relaxed sm:px-6">
								{olostep.requests} Olostep requests in the investigation, each
								saved with its id and time.
							</p>
						</div>
						<a
							href={`${data.repoUrl}#how-we-used-olostep`}
							target="_blank"
							rel="noreferrer"
							className={cx(
								"mt-6 inline-block rounded-sm py-2 font-medium text-[15px] text-white underline decoration-white/30 underline-offset-4 transition-colors duration-150 hover:decoration-white",
								FOCUS_ON_INK,
							)}
						>
							How PICKED uses Olostep
							<span className="sr-only"> (opens in a new tab)</span>
						</a>
					</div>
				</div>
			</Container>
		</Section>
	);
}
