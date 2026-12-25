import type { LandingData } from "./data";
import { Container, Section, SectionHead, cx } from "./ui";

type Comparison = LandingData["comparisons"][number];

const PANEL = "rounded-3xl bg-white ring-1 ring-stone-200";

/** "Google reviews quoted on the page" -> "Google reviews"; "Ratings on the delivery listing" -> "ratings". */
function metricNoun(metric: string): string {
	const head = metric.split(/ (?:quoted|on|in|from) /)[0]?.trim() || metric;
	return /^[A-Z][a-z]/.test(head) && !/^Google\b/.test(head)
		? head.charAt(0).toLowerCase() + head.slice(1)
		: head;
}

function ratioWord(r: number): string {
	return r < 3 ? String(Math.round(r * 2) / 2) : String(Math.round(r));
}

function pct(value: number, max: number): number {
	if (max <= 0 || value <= 0) return 0;
	return Math.max(2, Math.round((value / max) * 1000) / 10);
}

function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}

function BarRow({
	name,
	display,
	detail,
	width,
	you,
	size,
}: {
	name: string;
	display: string;
	detail: string;
	width: number;
	you: boolean;
	size: "lg" | "sm";
}) {
	return (
		<div>
			<div className="flex items-baseline justify-between gap-4">
				<p className="min-w-0 text-[0.9375rem] leading-snug">
					<span className="font-medium text-gray-950">{name}</span>{" "}
					<span className="block text-gray-600 sm:inline">{detail}</span>
				</p>
				<p
					className={cx(
						"shrink-0 font-display font-semibold text-gray-950 tabular-nums leading-none",
						size === "lg"
							? "text-[1.75rem] tracking-[-0.03em] sm:text-[2.25rem]"
							: "text-xl tracking-[-0.02em]",
					)}
				>
					{display}
				</p>
			</div>
			<div
				aria-hidden="true"
				className={cx(
					"mt-2.5 w-full overflow-hidden rounded-full bg-stone-100",
					size === "lg" ? "h-3.5" : "h-2",
				)}
			>
				<div
					className={cx(
						"h-full rounded-full",
						you ? "bg-gray-950" : "bg-stone-300",
					)}
					style={{ width: `${width}%` }}
				/>
			</div>
		</div>
	);
}

function ComparisonBlock({
	c,
	total,
	size,
}: { c: Comparison; total: number; size: "lg" | "sm" }) {
	const max = Math.max(c.you.value, c.rival.value);
	return (
		<div>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h4 className="font-semibold text-base text-gray-950">{c.domain}</h4>
				<p className="text-gray-600 text-sm tabular-nums">
					Cited in {c.answers} of {total} answers
				</p>
			</div>
			<p className="mt-1 text-gray-600 text-sm">{c.metric}</p>
			<div className={cx(size === "lg" ? "mt-7 space-y-6" : "mt-5 space-y-4")}>
				<BarRow
					name={c.you.name}
					display={c.you.display}
					detail={c.you.detail}
					width={pct(c.you.value, max)}
					you
					size={size}
				/>
				<BarRow
					name={c.rival.name}
					display={c.rival.display}
					detail={c.rival.detail}
					width={pct(c.rival.value, max)}
					you={false}
					size={size}
				/>
			</div>
		</div>
	);
}

function Comparisons({ data }: { data: LandingData }) {
	const [lead, ...rest] = data.comparisons;
	if (!lead) return null;
	const rivalAhead = lead.rival.value > lead.you.value;
	const ratio = lead.rival.value / Math.max(1, lead.you.value);
	const headline = rivalAhead
		? ratio >= 1.5
			? `${lead.rival.name} shows about ${ratioWord(ratio)} times as many ${metricNoun(lead.metric)} as ${lead.you.name}.`
			: `${lead.rival.name} shows more ${metricNoun(lead.metric)} than ${lead.you.name}.`
		: `${lead.you.name} is ahead on ${lead.domain}.`;

	return (
		<article
			aria-labelledby="why-compare-title"
			className={cx(
				PANEL,
				"flex flex-col p-6 sm:p-10 lg:col-span-7 lg:row-span-2",
			)}
		>
			<h3
				id="why-compare-title"
				className="max-w-[30rem] text-balance font-display font-semibold text-[1.625rem] leading-[1.12] tracking-[-0.03em] sm:text-[2rem]"
			>
				{headline}
			</h3>
			<p className="mt-3 max-w-[32rem] text-pretty text-[0.9375rem] text-gray-600 leading-relaxed">
				{lead.domain} is cited in {lead.answers} of the {data.stats.total} AI
				answers and shows each restaurant&apos;s review count. That gap is a
				likely reason AI picks {data.rival.name} in {data.rival.recommended}{" "}
				answers and {data.business.name} in {data.stats.recommended}.
			</p>

			<div className="mt-8 border-stone-200 border-t pt-7 sm:mt-10 sm:pt-8">
				<ComparisonBlock c={lead} total={data.stats.total} size="lg" />
			</div>

			{rest.length > 0 ? (
				<div aria-hidden="true" className="min-h-10 flex-1" />
			) : null}
			{rest.length > 0 ? (
				<div className="space-y-8 border-stone-200 border-t pt-7">
					{rest.map((c) => {
						const youAhead = c.you.value > c.rival.value;
						return (
							<div key={c.domain}>
								<ComparisonBlock c={c} total={data.stats.total} size="sm" />
								<p className="mt-4 text-gray-600 text-sm">
									{youAhead
										? `${c.you.name} is ahead on this one.`
										: `${c.rival.name} is ahead here too.`}
								</p>
							</div>
						);
					})}
				</div>
			) : null}
		</article>
	);
}

function SourcesRead({ data }: { data: LandingData }) {
	if (data.sources.length === 0) return null;
	const total = data.stats.total;
	return (
		<article
			aria-labelledby="why-sources-title"
			className={cx(PANEL, "p-6 sm:p-8 lg:col-span-5")}
		>
			<h3
				id="why-sources-title"
				className="font-semibold text-gray-950 text-lg tracking-[-0.01em]"
			>
				The sites AI read most
			</h3>
			<p className="mt-1 text-gray-600 text-sm">
				Pages the AI apps linked to in their answers.
			</p>
			<ol className="mt-6 space-y-4">
				{data.sources.map((s) => (
					<li key={s.domain}>
						<div className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
							<span className="min-w-0 truncate font-medium text-gray-950">
								{s.domain}
							</span>
							<span className="shrink-0 text-gray-600 text-sm tabular-nums">
								{s.answers} of {total} answers
							</span>
						</div>
						<div
							aria-hidden="true"
							className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-100"
						>
							<div
								className="h-full rounded-full bg-gray-950"
								style={{ width: `${pct(s.answers, total)}%` }}
							/>
						</div>
					</li>
				))}
			</ol>
		</article>
	);
}

function WebsiteFinding({ data }: { data: LandingData }) {
	const w = data.website;
	const j = data.journey;
	const hidden = w.pricedPages === 0;
	const stats = [
		{
			value: w.productPages,
			label: `Product ${plural(w.productPages, "page", "pages")} Olostep found`,
			note: null,
		},
		{
			value: w.crawlPagesRead,
			label: `${plural(w.crawlPagesRead, "Page", "Pages")} an AI crawl could read`,
			note:
				w.crawlChars > 0
					? `${w.crawlChars.toLocaleString("en-US")} characters`
					: null,
		},
		{
			value: w.pricedPages,
			label: `${plural(w.pricedPages, "Page", "Pages")} with prices`,
			note: null,
		},
	];
	return (
		<article
			aria-labelledby="why-site-title"
			className={cx(PANEL, "p-6 sm:p-8 lg:col-span-5")}
		>
			<h3
				id="why-site-title"
				className="font-semibold text-gray-950 text-lg tracking-[-0.01em]"
			>
				{hidden
					? "Your website hides your prices from AI"
					: "What AI can read on your website"}
			</h3>
			<p className="mt-1 text-gray-600 text-sm">
				Olostep mapped {data.business.websiteHost}, then read it the way an AI
				assistant does.
			</p>
			<dl className="mt-5 grid divide-y divide-stone-200 sm:mt-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
				{stats.map((s, i) => (
					<div
						key={s.label}
						className={cx(
							"flex flex-row-reverse items-baseline justify-end gap-4 py-3 sm:flex-col-reverse sm:items-stretch sm:gap-2 sm:py-0",
							i === 0
								? "pt-0 sm:pr-3"
								: i === stats.length - 1
									? "pb-0 sm:pl-3"
									: "sm:px-3",
						)}
					>
						<dt className="text-gray-600 text-sm leading-snug sm:text-[0.8125rem]">
							{s.label}
							{s.note ? (
								<span className="text-gray-500 sm:mt-0.5 sm:block">
									<span className="sm:hidden">, </span>
									{s.note}
								</span>
							) : null}
						</dt>
						<dd className="w-10 shrink-0 font-display font-semibold text-[2rem] text-gray-950 tabular-nums leading-none tracking-[-0.035em] sm:w-auto sm:text-[2.25rem]">
							{s.value}
						</dd>
					</div>
				))}
			</dl>
			{j.steps > 0 ? (
				<div className="mt-7 border-stone-200 border-t pt-6">
					<p className="text-gray-600 text-sm">
						{j.completed
							? `A robot shopper reached the prices in ${j.steps} steps and ${j.seconds} seconds.`
							: `A robot shopper looked for a price for ${j.steps} steps and ${j.seconds} seconds, then stopped here:`}
					</p>
					{j.headline ? (
						<blockquote className="mt-3 text-pretty border-gray-950 border-l-2 pl-4 font-medium text-[1.0625rem] text-gray-950 leading-snug">
							{j.headline}
						</blockquote>
					) : null}
				</div>
			) : null}
		</article>
	);
}

export function WhyYouLost({ data }: { data: LandingData }) {
	const rival = data.rival.name || "your rival";
	return (
		<Section id="why" tone="paper" labelledBy="why-title">
			<Container>
				<SectionHead
					id="why-title"
					title={`Why AI picks ${rival}.`}
					lede={`AI answers repeat what food guides and listings say. PICKED reads those same pages with Olostep and puts ${data.business.name} next to ${rival}, so you can see the likely reasons.`}
				/>
				<div className="mt-12 grid gap-5 sm:mt-16 lg:grid-cols-12 lg:gap-6">
					<Comparisons data={data} />
					<SourcesRead data={data} />
					<WebsiteFinding data={data} />
				</div>
			</Container>
		</Section>
	);
}
