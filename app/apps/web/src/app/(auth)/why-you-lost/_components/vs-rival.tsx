import { Provenance, Section, SourceLink, Verdict } from "@/components/picked/primitives";
import type { PickedListingSide, PickedPlatformComparison } from "@/lib/picked/types";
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

/** A value cell; the row's leader gets a small dot and word, colored from the owner's point of view. */
function Cell({
	side,
	children,
	lead,
	self,
}: {
	side: PickedListingSide;
	children: ReactNode;
	lead?: Lead;
	self: Exclude<Lead, null>;
}) {
	if (side.error) {
		return <span className="text-sm text-gray-500 dark:text-gray-400">Not read</span>;
	}
	const leads = lead === self;
	const good = self === "business";
	return (
		<span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
			<span
				className={cn(
					"text-[15px] tabular-nums",
					leads ? "font-semibold text-gray-950 dark:text-gray-50" : "text-gray-700 dark:text-gray-300",
				)}
			>
				{children}
			</span>
			{leads ? (
				<span
					className={cn(
						"inline-flex items-center gap-1 text-xs font-medium",
						good ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400",
					)}
				>
					<span className={cn("size-1.5 rounded-full", good ? "bg-emerald-500" : "bg-rose-500")} aria-hidden />
					Leads
				</span>
			) : null}
		</span>
	);
}

function Muted({ children }: { children: ReactNode }) {
	return <span className="text-gray-500 dark:text-gray-400">{children}</span>;
}

function Row({
	label,
	business,
	competitor,
}: {
	label: ReactNode | null;
	business: ReactNode;
	competitor: ReactNode;
}) {
	return (
		<div className="grid grid-cols-2 gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,1fr)] sm:items-baseline sm:gap-x-5">
			{label == null ? (
				<div className="hidden sm:block" aria-hidden />
			) : (
				<div className="col-span-2 text-[13px] text-gray-500 sm:col-span-1 sm:text-sm lg:text-[15px] dark:text-gray-400">{label}</div>
			)}
			<div className="min-w-0">{business}</div>
			<div className="min-w-0">{competitor}</div>
		</div>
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
	const reach = sourceReach(c.aiAnswers, c.aiCitations, totalAnswers);
	const leads = leadsFor(c);
	const verdict = platformVerdict(c, businessName);
	const bizName = c.business.name || businessName;
	const day = fmtDay(c.collectedAt);
	const bothPages = Boolean(c.business.url && c.competitor.url);
	const showRange = Boolean(c.business.priceRange || c.competitor.priceRange);
	const errors = [c.business, c.competitor].filter((s) => s.error);

	const rating = (s: PickedListingSide) => fmtRating(s.rating) ?? <Muted>No rating shown</Muted>;
	const reviews = (s: PickedListingSide) => reviewCount(s) ?? <Muted>None shown</Muted>;
	const prices = (s: PickedListingSide) =>
		s.pricesVisible > 0 ? `${fmtInt(s.pricesVisible)} item${s.pricesVisible === 1 ? "" : "s"}` : <Muted>No prices shown</Muted>;
	const range = (s: PickedListingSide) => fmtPriceRange(s.priceRange) ?? <Muted>Not shown</Muted>;
	const link = (s: PickedListingSide) =>
		s.url ? <SourceLink url={s.url} label="View listing" className="max-sm:min-h-9" /> : <Muted>No link</Muted>;

	return (
		<div className="flex flex-col rounded-xl border border-gray-200/70 bg-stone-50/40 p-5 sm:p-6 dark:border-white/10 dark:bg-white/[0.02]">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0 space-y-0.5">
					<h3 className="text-base font-semibold text-gray-950 lg:text-[17px] dark:text-gray-50">{c.domain}</h3>
					<p className="text-sm text-gray-500 dark:text-gray-400">{reach.text}</p>
				</div>
				<Verdict tone={verdict.tone}>{verdict.label}</Verdict>
			</div>

			<div className="mt-4 divide-y divide-gray-100 border-y border-gray-100 dark:divide-white/5 dark:border-white/5">
				<Row
					label={null}
					business={
						<span className="text-sm font-semibold text-gray-950 dark:text-gray-50">
							{bizName} <span className="font-normal text-gray-500 dark:text-gray-400">(you)</span>
						</span>
					}
					competitor={
						<span className="text-sm font-semibold text-gray-950 dark:text-gray-50">{c.competitor.name}</span>
					}
				/>
				<Row
					label="Rating"
					business={<Cell side={c.business} lead={leads.rating} self="business">{rating(c.business)}</Cell>}
					competitor={<Cell side={c.competitor} lead={leads.rating} self="competitor">{rating(c.competitor)}</Cell>}
				/>
				<Row
					label={reviewsLabel(c)}
					business={<Cell side={c.business} lead={leads.reviews} self="business">{reviews(c.business)}</Cell>}
					competitor={<Cell side={c.competitor} lead={leads.reviews} self="competitor">{reviews(c.competitor)}</Cell>}
				/>
				<Row
					label="Menu items with prices"
					business={<Cell side={c.business} lead={leads.prices} self="business">{prices(c.business)}</Cell>}
					competitor={<Cell side={c.competitor} lead={leads.prices} self="competitor">{prices(c.competitor)}</Cell>}
				/>
				{showRange ? (
					<Row
						label="Price range"
						business={<Cell side={c.business} self="business">{range(c.business)}</Cell>}
						competitor={<Cell side={c.competitor} self="competitor">{range(c.competitor)}</Cell>}
					/>
				) : null}
				<Row label="Listing page" business={link(c.business)} competitor={link(c.competitor)} />
			</div>

			<p className="mt-4 max-w-[72ch] text-[15px] leading-relaxed font-medium text-pretty text-gray-900 dark:text-gray-100">
				{verdict.text}
			</p>
			{errors.length > 0 ? (
				<p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
					{errors.map((s) => `${s.name || "A listing"}: ${s.error}`).join("; ")}
				</p>
			) : null}
			<div className="mt-auto pt-4">
				<Provenance>
					{bothPages ? "Both pages" : "Pages"} read by Olostep{day ? ` on ${day}` : ""}.
				</Provenance>
			</div>
		</div>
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
		(a, b) => (b.aiAnswers ?? 0) - (a.aiAnswers ?? 0) || b.aiCitations - a.aiCitations,
	);
	return (
		<div id="vs-rival" className="scroll-mt-6">
			<Section
				title={`You vs ${rival ?? "your top rival"} on the sites AI reads`}
				description={`AI leans on these listings when it answers. Olostep opened ${businessName}'s page and ${rival ?? "the rival"}'s page on each site and read them side by side.`}
			>
				<div className={cn("grid grid-cols-1 gap-6", sorted.length >= 2 && "xl:grid-cols-2")}>
					{sorted.map((c) => (
						<Platform key={c.domain} c={c} businessName={businessName} totalAnswers={totalAnswers} />
					))}
				</div>
			</Section>
		</div>
	);
}
