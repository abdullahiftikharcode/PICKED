import { Section, SourceLink, Verdict } from "@/components/picked/primitives";
import type {
	PickedListingSide,
	PickedPlatformComparison,
} from "@/lib/picked/types";
import { cn } from "@picked/utils";
import type { ReactNode } from "react";
import {
	type Lead,
	fmtDay,
	fmtInt,
	fmtPriceRange,
	fmtRating,
	leadsFor,
	platformVerdict,
	reviewCount,
	reviewsLabel,
	sourceReach,
} from "./compare";

function pct(value: number, max: number): number {
	if (max <= 0 || value <= 0) return 0;
	return Math.max(2, Math.round((value / max) * 1000) / 10);
}

/** "Cited in 11 of 18 AI answers", same words as the landing page; falls back to the link count. */
function reachText(c: PickedPlatformComparison, totalAnswers: number): string {
	const answers = c.aiAnswers ?? 0;
	if (answers > 0 && totalAnswers >= answers)
		return `Cited in ${fmtInt(answers)} of ${fmtInt(totalAnswers)} AI answers`;
	return sourceReach(c.aiAnswers, c.aiCitations, totalAnswers).text;
}

/** One listing's figure as a labelled bar: the business in ink, the rival in stone, as on the landing page. */
function BarRow({
	name,
	display,
	width,
	you,
}: { name: string; display: string; width: number; you: boolean }) {
	return (
		<div>
			<div className="flex items-baseline justify-between gap-4">
				<p className="min-w-0 text-[0.9375rem] leading-snug">
					<span className="font-medium text-gray-950 dark:text-gray-50">
						{name}
					</span>
					{you ? (
						<span className="text-gray-500 dark:text-gray-400"> (you)</span>
					) : null}
				</p>
				<p className="shrink-0 font-display text-[1.625rem] leading-none font-semibold tracking-[-0.03em] text-gray-950 tabular-nums dark:text-gray-50">
					{display}
				</p>
			</div>
			<div
				aria-hidden
				className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-white/10"
			>
				<div
					className={cn(
						"h-full rounded-full",
						you ? "bg-gray-950 dark:bg-white" : "bg-stone-300 dark:bg-white/30",
					)}
					style={{ width: `${width}%` }}
				/>
			</div>
		</div>
	);
}

function Muted({ children }: { children: ReactNode }) {
	return (
		<span className="font-normal text-gray-500 dark:text-gray-400">
			{children}
		</span>
	);
}

/** A value cell in the facts table; the leader is set in ink with a dot coloured from the owner's side. */
function Value({
	side,
	lead,
	self,
	children,
}: {
	side: PickedListingSide;
	lead?: Lead;
	self: Exclude<Lead, null>;
	children: ReactNode;
}) {
	if (side.error) return <Muted>Not read</Muted>;
	const leads = lead === self;
	const good = self === "business";
	return (
		<span
			className={cn(
				"inline-flex items-center justify-end gap-1.5",
				leads
					? "font-semibold text-gray-950 dark:text-gray-50"
					: "text-gray-700 dark:text-gray-300",
			)}
		>
			{leads ? (
				<span
					className={cn(
						"size-1.5 shrink-0 rounded-full",
						good ? "bg-emerald-500" : "bg-rose-500",
					)}
					aria-hidden
				/>
			) : null}
			{children}
			{leads ? <span className="sr-only"> (leads)</span> : null}
		</span>
	);
}

function FactRow({
	label,
	business,
	competitor,
}: { label: ReactNode; business: ReactNode; competitor: ReactNode }) {
	return (
		<tr className="border-t border-stone-200 dark:border-white/10">
			<th
				scope="row"
				className="py-3 pr-3 text-left align-top text-[0.8125rem] font-normal text-gray-600 dark:text-gray-400"
			>
				{label}
			</th>
			<td className="py-3 pl-3 text-right align-top text-sm tabular-nums sm:whitespace-nowrap">
				{business}
			</td>
			<td className="py-3 pl-3 text-right align-top text-sm tabular-nums sm:whitespace-nowrap">
				{competitor}
			</td>
		</tr>
	);
}

function Platform({
	c,
	businessName,
	totalAnswers,
}: {
	c: PickedPlatformComparison;
	businessName: string;
	totalAnswers: number;
}) {
	const leads = leadsFor(c);
	const verdict = platformVerdict(c, businessName);
	const bizName = c.business.name || businessName;
	const rivalName = c.competitor.name || "Rival";
	const day = fmtDay(c.collectedAt);
	const bothPages = Boolean(c.business.url && c.competitor.url);
	const showRange = Boolean(c.business.priceRange || c.competitor.priceRange);
	const errors = [c.business, c.competitor].filter((s) => s.error);

	// Bars only when both counts exist and come from the same place, so the comparison is fair.
	const a = c.business.reviews;
	const b = c.competitor.reviews;
	const bars =
		!c.business.error &&
		!c.competitor.error &&
		a != null &&
		b != null &&
		(c.business.reviewsSource ?? null) === (c.competitor.reviewsSource ?? null);
	const max = bars ? Math.max(a, b) : 0;

	const rating = (s: PickedListingSide) =>
		fmtRating(s.rating) ?? <Muted>None shown</Muted>;
	const reviews = (s: PickedListingSide) =>
		reviewCount(s) ?? <Muted>None shown</Muted>;
	const prices = (s: PickedListingSide) =>
		s.pricesVisible > 0 ? fmtInt(s.pricesVisible) : <Muted>None shown</Muted>;
	const range = (s: PickedListingSide) =>
		fmtPriceRange(s.priceRange) ?? <Muted>Not shown</Muted>;
	const link = (s: PickedListingSide) =>
		s.url ? (
			<SourceLink
				url={s.url}
				label="Open"
				className="text-[0.8125rem] max-sm:min-h-9"
			/>
		) : (
			<Muted>No link</Muted>
		);

	return (
		<article className="py-8 first:pt-0 last:pb-0">
			<header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
				<div className="min-w-0">
					<h3 className="font-display text-lg leading-snug font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50">
						{c.domain}
					</h3>
					<p className="mt-0.5 text-sm text-gray-600 tabular-nums dark:text-gray-400">
						{reachText(c, totalAnswers)}
					</p>
				</div>
				<Verdict tone={verdict.tone}>{verdict.label}</Verdict>
			</header>

			<div
				className={cn(
					"mt-6 grid gap-8",
					bars && "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12",
				)}
			>
				{bars ? (
					<div className="min-w-0">
						<p className="text-[0.8125rem] text-gray-600 dark:text-gray-400">
							{reviewsLabel(c)}
						</p>
						<div className="mt-4 space-y-5">
							<BarRow
								name={bizName}
								display={reviewCount(c.business) ?? fmtInt(a)}
								width={pct(a, max)}
								you
							/>
							<BarRow
								name={rivalName}
								display={reviewCount(c.competitor) ?? fmtInt(b)}
								width={pct(b, max)}
								you={false}
							/>
						</div>
					</div>
				) : null}

				<table
					className={cn("w-full min-w-0 table-fixed", !bars && "max-w-2xl")}
				>
					<caption className="sr-only">
						{bizName} and {rivalName} on {c.domain}
					</caption>
					<colgroup>
						<col className="w-[34%]" />
						<col className="w-[33%]" />
						<col className="w-[33%]" />
					</colgroup>
					<thead>
						<tr>
							<td />
							<th
								scope="col"
								className="pb-2.5 pl-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400"
							>
								{bizName}
							</th>
							<th
								scope="col"
								className="pb-2.5 pl-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400"
							>
								{rivalName}
							</th>
						</tr>
					</thead>
					<tbody>
						<FactRow
							label="Rating"
							business={
								<Value side={c.business} lead={leads.rating} self="business">
									{rating(c.business)}
								</Value>
							}
							competitor={
								<Value
									side={c.competitor}
									lead={leads.rating}
									self="competitor"
								>
									{rating(c.competitor)}
								</Value>
							}
						/>
						{bars ? null : (
							<FactRow
								label={reviewsLabel(c)}
								business={
									<Value side={c.business} lead={leads.reviews} self="business">
										{reviews(c.business)}
									</Value>
								}
								competitor={
									<Value
										side={c.competitor}
										lead={leads.reviews}
										self="competitor"
									>
										{reviews(c.competitor)}
									</Value>
								}
							/>
						)}
						<FactRow
							label="Menu items with prices"
							business={
								<Value side={c.business} lead={leads.prices} self="business">
									{prices(c.business)}
								</Value>
							}
							competitor={
								<Value
									side={c.competitor}
									lead={leads.prices}
									self="competitor"
								>
									{prices(c.competitor)}
								</Value>
							}
						/>
						{showRange ? (
							<FactRow
								label="Price range"
								business={
									<Value side={c.business} self="business">
										{range(c.business)}
									</Value>
								}
								competitor={
									<Value side={c.competitor} self="competitor">
										{range(c.competitor)}
									</Value>
								}
							/>
						) : null}
						<FactRow
							label="Listing page"
							business={link(c.business)}
							competitor={link(c.competitor)}
						/>
					</tbody>
				</table>
			</div>

			<p className="mt-6 max-w-[72ch] text-[0.9375rem] leading-relaxed font-medium text-pretty text-gray-950 dark:text-gray-100">
				{verdict.text}
			</p>
			<p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
				{bothPages ? "Both pages" : "Pages"} read by Olostep
				{day ? ` on ${day}` : ""}.
				{errors.length > 0
					? ` ${errors.map((s) => `${s.name || "A listing"}: ${s.error}`).join("; ")}.`
					: ""}
			</p>
		</article>
	);
}

/** Feature B: the business's listing vs the top rival's, on the sites AI cites most. */
export function VsRivalSection({
	comparisons,
	businessName,
	rival,
	totalAnswers,
}: {
	comparisons: PickedPlatformComparison[];
	businessName: string;
	rival: string | null;
	totalAnswers: number;
}) {
	if (comparisons.length === 0) return null;
	const sorted = [...comparisons].sort(
		(a, b) =>
			(b.aiAnswers ?? 0) - (a.aiAnswers ?? 0) || b.aiCitations - a.aiCitations,
	);
	return (
		<Section
			id="vs-rival"
			title={`You vs ${rival ?? "your top rival"} on the sites AI reads`}
			description={`AI leans on these listings when it answers. Olostep opened ${businessName}'s page and ${rival ?? "the rival"}'s page on each site and read them side by side.`}
		>
			<div className="divide-y divide-stone-200 border-t border-stone-200 pt-8 dark:divide-white/10 dark:border-white/10">
				{sorted.map((c) => (
					<Platform
						key={c.domain}
						c={c}
						businessName={businessName}
						totalAnswers={totalAnswers}
					/>
				))}
			</div>
		</Section>
	);
}
