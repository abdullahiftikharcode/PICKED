import { FileCode2, FileText } from "lucide-react";
import type { ReactNode } from "react";
import type { LandingData } from "./data";
import { AnswerTile, Container, Section, SectionHead, cx } from "./ui";

function joinAnd(items: string[]): string {
	if (items.length < 2) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function plural(n: number, one: string, many = `${one}s`): string {
	return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

/** Step 1: the 18 answers as tiny tiles, one row per AI app. */
function AnswersArtifact({ data }: { data: LandingData }) {
	return (
		<div>
			<ul className="space-y-1.5">
				{data.engines.map((e) => (
					<li key={e.id} className="flex items-center gap-3">
						<span className="w-[5.25rem] shrink-0 text-[13px] text-gray-600">
							{e.label}
						</span>
						<span className="flex gap-1">
							{data.questions.map((q) => {
								const t = data.tiles.find(
									(x) => x.engine === e.id && x.queryId === q.id,
								);
								return (
									<AnswerTile
										key={q.id}
										status={t?.status ?? "none"}
										rank={t?.rank}
										size="xs"
									/>
								);
							})}
						</span>
					</li>
				))}
			</ul>
			<p className="mt-3 text-gray-950 text-sm">
				{data.stats.total} answers. {data.business.name} recommended in{" "}
				{data.stats.recommended}.
			</p>
		</div>
	);
}

/** Step 2: the sites the answers cited most. */
function SourcesArtifact({ data }: { data: LandingData }) {
	return (
		<ul className="space-y-2">
			{data.sources.slice(0, 3).map((s) => (
				<li
					key={s.domain}
					className="rounded-lg bg-white px-3 py-2 ring-1 ring-stone-200"
				>
					<p className="font-medium text-gray-950 text-sm">{s.domain}</p>
					<p className="text-[13px] text-gray-600 tabular-nums">
						Cited in {s.answers} of {data.stats.total} answers
					</p>
				</li>
			))}
		</ul>
	);
}

/** Step 3: the robot shopper's walk, which stops before the prices, and the AI crawl. */
function WalkArtifact({ data }: { data: LandingData }) {
	const { journey, website } = data;
	return (
		<div>
			<div aria-hidden className="flex items-center gap-[3px]">
				{Array.from({ length: journey.steps }, (_, i) => (
					<span key={i} className="h-1.5 flex-1 rounded-full bg-gray-800" />
				))}
				{journey.completed ? null : (
					<>
						<span className="mx-1 h-3.5 w-0.5 rounded-full bg-gray-950" />
						<span className="h-1.5 w-7 rounded-full border border-stone-400 border-dashed" />
					</>
				)}
			</div>
			<p className="mt-2.5 flex justify-between gap-3 text-[13px] text-gray-600 tabular-nums">
				<span>
					{journey.completed ? "Reached prices" : "Stopped"} at step{" "}
					{journey.steps}, after {journey.seconds} s
				</span>
				{journey.completed ? null : <span>Prices</span>}
			</p>
			<p className="mt-3 border-stone-300 border-l-2 pl-3 text-gray-950 text-sm leading-snug">
				{journey.headline}
			</p>
			<p className="mt-3 text-[13px] text-gray-600 tabular-nums">
				AI crawl read {plural(website.crawlPagesRead, "page")},{" "}
				{plural(website.crawlChars, "character")},{" "}
				{website.pricedPages === 0
					? "no prices"
					: `${plural(website.pricedPages, "page")} with prices`}
				.
			</p>
		</div>
	);
}

/** Step 4: the ready files, and the fix to make first. */
function FixesArtifact({ data }: { data: LandingData }) {
	const first = data.actions[0];
	return (
		<div>
			<ul className="divide-y divide-stone-200 border-stone-200 border-b">
				{data.files.map((f) => {
					const Icon = /\.(jsonld|json|html)$/.test(f.filename)
						? FileCode2
						: FileText;
					return (
						<li
							key={f.filename}
							className="flex items-center gap-2.5 py-2 first:pt-0"
						>
							<Icon
								aria-hidden
								className="size-4 shrink-0 text-gray-500"
								strokeWidth={1.75}
							/>
							<span
								className="truncate font-medium text-gray-950 text-sm"
								title={f.title}
							>
								{f.filename}
							</span>
						</li>
					);
				})}
			</ul>
			{first ? (
				<p className="mt-3 text-gray-600 text-sm leading-snug">
					Fix first: <span className="text-gray-950">{first.title}.</span>
				</p>
			) : null}
		</div>
	);
}

export function HowItWorks({ data }: { data: LandingData }) {
	const { business } = data;
	const engines = joinAnd(data.engines.map((e) => e.label));
	const steps: Array<{ title: string; text: string; artifact: ReactNode }> = [
		{
			title: "Ask the AI apps",
			text: `PICKED asks ${engines} the questions your customers ask, through Olostep's AI-engine parsers.`,
			artifact: <AnswersArtifact data={data} />,
		},
		{
			title: "Read what the AI read",
			text: "Olostep reads the sites the answers cite. PICKED compares your listings there with your top rival's.",
			artifact: <SourcesArtifact data={data} />,
		},
		{
			title: "Walk your website like a customer",
			text: "A robot shopper tries to find your prices. An Olostep crawl reads your site the way an AI crawler does.",
			artifact: <WalkArtifact data={data} />,
		},
		{
			title: "Hand you the fixes",
			text: `You get ${plural(data.actions.length, "fix", "fixes")} in order, ${plural(data.files.length, "ready file")} and a weekly report on WhatsApp.`,
			artifact: <FixesArtifact data={data} />,
		},
	];

	return (
		<Section id="how" tone="paper" labelledBy="how-title">
			<Container>
				<SectionHead
					id="how-title"
					title="From a customer's question to a fix you can make."
					lede={`PICKED runs four steps on its own. Under each one is what it found for ${business.name}.`}
				/>

				<ol className="mt-14 sm:mt-16 lg:grid lg:grid-cols-4 lg:grid-rows-[auto_auto_1fr] lg:gap-x-8">
					{steps.map((s, i) => {
						const last = i === steps.length - 1;
						return (
							<li
								key={s.title}
								className={cx(
									"relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 lg:row-span-3 lg:grid-cols-1 lg:grid-rows-subgrid lg:pb-0",
									!last && "pb-14",
								)}
							>
								{last ? null : (
									<span
										aria-hidden
										className="absolute top-10 bottom-2 left-4 w-px bg-stone-200 lg:top-4 lg:right-[-1rem] lg:bottom-auto lg:left-12 lg:h-px lg:w-auto"
									/>
								)}
								<span className="relative row-span-2 flex size-8 items-center justify-center rounded-full bg-white font-semibold text-gray-950 text-sm tabular-nums ring-1 ring-stone-300 lg:row-span-1">
									{i + 1}
								</span>
								<div className="lg:mt-6">
									<h3 className="mt-0.5 text-balance font-display font-semibold text-[1.375rem] text-gray-950 leading-7 tracking-[-0.025em] lg:mt-0">
										{s.title}
									</h3>
									<p className="mt-2 text-pretty text-[15px] text-gray-600 leading-relaxed">
										{s.text}
									</p>
								</div>
								<div className="mt-6 border-stone-200 border-t pt-4 lg:mt-7">
									<p className="text-[13px] text-gray-600">
										In the {business.name} run
									</p>
									<div className="mt-3">{s.artifact}</div>
								</div>
							</li>
						);
					})}
				</ol>
			</Container>
		</Section>
	);
}
