import Link from "next/link";
import type { ReactNode } from "react";
import type { LandingData } from "./data";
import { ReportGrid } from "./report-grid";
import { Container, FOCUS, Section, SectionHead, cx } from "./ui";

function joinAnd(items: string[]): string {
	if (items.length < 2) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** One cell per answer; green cells are answers that recommended the business. */
function Meter({
	value,
	total,
	label,
}: { value: number; total: number; label: string }) {
	return (
		<div role="img" aria-label={label} className="flex gap-[3px]">
			{Array.from({ length: total }, (_, i) => (
				<span
					key={i}
					className={cx(
						"h-1.5 flex-1 rounded-full",
						i < value ? "bg-emerald-600" : "bg-stone-200",
					)}
				/>
			))}
		</div>
	);
}

function Figure({
	label,
	value,
	note,
	children,
}: { label: string; value: string; note: string; children?: ReactNode }) {
	return (
		<div className="flex flex-col py-6 sm:px-8 sm:py-8 sm:last:pr-0 sm:first:pl-0">
			<dt className="text-gray-600 text-sm">{label}</dt>
			<dd className="mt-2.5 font-display font-semibold text-[1.75rem] text-gray-950 tabular-nums leading-none tracking-[-0.03em]">
				{value}
			</dd>
			<dd className="mt-2 text-gray-600 text-sm tabular-nums">{note}</dd>
			{children ? <dd className="mt-auto pt-5">{children}</dd> : null}
		</div>
	);
}

export function Report({ data }: { data: LandingData }) {
	const { business, stats, rival } = data;
	const engineLabel = new Map(data.engines.map((e) => [e.id, e.label]));
	const engineNames = joinAnd(data.engines.map((e) => e.label));
	const browserEngines = joinAnd(
		[
			...new Set(
				data.tiles
					.filter((t) => t.collector === "browser")
					.map((t) => t.engine),
			),
		].map((id) => engineLabel.get(id) ?? id),
	);
	const place = [business.area, business.city].filter(Boolean).join(", ");

	return (
		<Section id="report" tone="tint" labelledBy="report-title">
			<Container>
				<SectionHead
					id="report-title"
					title={`AI recommends ${business.name} in ${stats.recommended} of ${stats.total} answers.`}
					lede={`We asked ${engineNames} the ${stats.questions} questions ${business.name}'s customers ask. ${rival.name}, the top rival, was recommended in ${rival.recommended}.`}
				/>

				<div className="mt-12 overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200 sm:mt-14">
					<div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-stone-200 border-b px-5 py-4 sm:px-8 lg:px-10">
						<p className="text-[15px] text-gray-950">
							<span className="font-semibold">{business.name}</span>
							<span className="ml-2 text-gray-600">{place}</span>
						</p>
						<p className="text-gray-600 text-sm tabular-nums">
							Checked {data.checkedOn}
						</p>
					</div>

					<div className="px-5 py-7 sm:px-8 sm:py-9 lg:p-10">
						<ReportGrid
							engines={data.engines}
							questions={data.questions}
							tiles={data.tiles}
							businessName={business.name}
						/>
					</div>

					<dl className="grid divide-y divide-stone-200 border-stone-200 border-t bg-stone-50/60 px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-8 lg:px-10">
						<Figure
							label="Recommended"
							value={`${stats.recommended} of ${stats.total}`}
							note={`${stats.recommendedPct}% of answers`}
						>
							<Meter
								value={stats.recommended}
								total={stats.total}
								label={`${business.name} recommended in ${stats.recommended} of ${stats.total} answers`}
							/>
						</Figure>
						<Figure
							label="Top rival"
							value={rival.name}
							note={`Recommended in ${rival.recommended} of ${stats.total}`}
						>
							<Meter
								value={rival.recommended}
								total={stats.total}
								label={`${rival.name} recommended in ${rival.recommended} of ${stats.total} answers`}
							/>
						</Figure>
						<Figure
							label="Usual rank when recommended"
							value={stats.usualRank}
							note={`${rival.name}: ${rival.usualRank.charAt(0).toLowerCase()}${rival.usualRank.slice(1)}`}
						/>
					</dl>
				</div>

				<div className="mt-5 flex flex-col gap-3 text-gray-600 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
					<p className="max-w-[44rem] text-pretty">
						{stats.viaOlostep} answers collected through Olostep
						{stats.viaBrowser > 0
							? `, ${stats.viaBrowser} in a signed-in ${browserEngines} browser`
							: ""}
						. Asked from the US, Olostep&apos;s default country.
					</p>
					<Link
						href="/demo/overview"
						className={cx(
							"-my-2 shrink-0 self-start rounded-sm py-2 font-medium text-gray-950 underline decoration-stone-300 underline-offset-4 transition-colors duration-150 hover:decoration-gray-950",
							FOCUS,
						)}
					>
						Open the full report
					</Link>
				</div>
			</Container>
		</Section>
	);
}
