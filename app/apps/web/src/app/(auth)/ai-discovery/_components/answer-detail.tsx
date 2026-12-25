"use client";

import { SourceLink } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { cn, formatMarkdown } from "@picked/utils";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import type { ReactNode } from "react";
import {
	engineLabel,
	formatDay,
	isBusiness,
	joinNames,
	newSearches,
	questionNamesBusiness,
} from "./discovery-utils";

const SOURCES_SHOWN = 6;

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white";

/** Small sentence-case label above a fact. */
export function FactLabel({ children }: { children: ReactNode }) {
	return (
		<p className="text-[0.8125rem] font-medium text-gray-500 dark:text-gray-400">
			{children}
		</p>
	);
}

/* ------------------------------------------------------------------ */
/* Outcome tile: the same square as the answer strip and the landing.   */
/* ------------------------------------------------------------------ */

export type Outcome = "recommended" | "mentioned" | "missing";

const TILE: Record<Outcome, string> = {
	recommended:
		"bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950",
	mentioned:
		"bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-600/30 dark:bg-amber-500/15 dark:text-amber-300",
	missing:
		"bg-rose-100/80 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300",
};

export function outcomeOf(r: {
	recommended: boolean;
	businessMentioned?: boolean;
	mentioned?: boolean;
}): Outcome {
	if (r.recommended) return "recommended";
	if (r.businessMentioned ?? r.mentioned) return "mentioned";
	return "missing";
}

export function outcomeTitle(
	outcome: Outcome,
	position?: number | null,
): string {
	if (outcome === "recommended")
		return position ? `Recommended #${position}` : "Recommended";
	if (outcome === "mentioned") return "Mentioned, not recommended";
	return "Not mentioned";
}

/** Coloured square with a shape per outcome (rank, dot, dash), so it reads without colour. */
export function OutcomeTile({
	outcome,
	position,
	size = "md",
}: {
	outcome: Outcome;
	position?: number | null;
	size?: "xs" | "md";
}) {
	return (
		<span
			aria-hidden
			className={cn(
				"inline-flex shrink-0 items-center justify-center font-semibold tabular-nums",
				size === "md"
					? "size-10 rounded-[10px] text-[0.9375rem]"
					: "size-4 rounded-[4px] text-[10px]",
				TILE[outcome],
			)}
		>
			{outcome === "recommended" ? (position ?? "") : null}
			{outcome === "mentioned" ? (
				<span
					className={cn(
						"rounded-full bg-current",
						size === "md" ? "size-1.5" : "size-1",
					)}
				/>
			) : null}
			{outcome === "missing" ? (
				<span
					className={cn(
						"h-0.5 rounded-full bg-current",
						size === "md" ? "w-3" : "w-2",
					)}
				/>
			) : null}
		</span>
	);
}

/** Verdict header: tile, verdict title, and a quiet line under it. */
export function OutcomeHeading({
	outcome,
	position,
	caption,
}: {
	outcome: Outcome;
	position?: number | null;
	caption: ReactNode;
}) {
	return (
		<div className="flex items-center gap-3.5">
			<OutcomeTile outcome={outcome} position={position} />
			<div className="min-w-0">
				<p className="text-[0.9375rem] leading-5 font-semibold text-gray-950 dark:text-gray-50">
					{outcomeTitle(outcome, position)}
				</p>
				<p className="mt-0.5 text-[0.8125rem] leading-5 text-gray-500 dark:text-gray-400">
					{caption}
				</p>
			</div>
		</div>
	);
}

/* ------------------------------------------------------------------ */
/* Facts                                                               */
/* ------------------------------------------------------------------ */

/** Map-card names as tags; the business itself is marked in green when the AI showed it. */
export function PlaceNames({
	places,
	businessName,
}: { places: string[]; businessName: string }) {
	return (
		<ul className="flex flex-wrap gap-1.5">
			{places.map((place) => {
				const own = isBusiness(place, businessName);
				return (
					<li
						key={place}
						className={cn(
							"inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
							own
								? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20 ring-inset dark:bg-emerald-500/10 dark:text-emerald-300"
								: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
						)}
					>
						{place}
						{own ? <span className="sr-only"> (you)</span> : null}
					</li>
				);
			})}
		</ul>
	);
}

/** The web searches an AI ran, shown as search-box lines. */
export function SearchList({ searches }: { searches: string[] }) {
	return (
		<ul className="space-y-1.5">
			{searches.map((q) => (
				<li
					key={q}
					className="flex min-w-0 items-start gap-2.5 rounded-lg bg-white px-3 py-2 text-sm leading-snug text-gray-950 ring-1 ring-stone-200 ring-inset dark:bg-neutral-950 dark:text-gray-100 dark:ring-white/10"
				>
					<Search
						className="mt-0.5 size-3.5 shrink-0 text-gray-400"
						strokeWidth={2}
						aria-hidden
					/>
					<span className="min-w-0 text-pretty">{q}</span>
				</li>
			))}
		</ul>
	);
}

/** "Disclosure" summary row, styled once for every <details> on the page. */
export function DisclosureSummary({ children }: { children: ReactNode }) {
	return (
		<summary
			className={cn(
				"inline-flex h-8 w-fit cursor-pointer list-none items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-medium text-gray-950 ring-1 ring-stone-300 ring-inset select-none hover:bg-white hover:ring-stone-400 dark:text-gray-100 dark:ring-white/15 dark:hover:bg-white/5 [&::-webkit-details-marker]:hidden",
				FOCUS,
			)}
		>
			<ChevronDown
				className="size-4 shrink-0 -rotate-90 text-gray-500 transition-transform group-open:rotate-0 motion-reduce:transition-none"
				aria-hidden
			/>
			{children}
		</summary>
	);
}

/**
 * Engine widget tags such as Gemini's `<Image ... />` and `<ElicitationsGroup>` carry no answer
 * text, but they make formatMarkdown treat the whole answer as HTML and flatten it into one
 * paragraph. Drop the tags (any text between them stays).
 */
function withoutWidgets(markdown: string): string {
	return markdown.replace(/<\/?[A-Z][\w-]*\b[^>]*>/g, "");
}

/** Rendered markdown answer, scrollable when long. */
export function AnswerBody({ markdown }: { markdown: string }) {
	return (
		<div
			className="prose prose-sm prose-stone mt-3 max-h-[28rem] max-w-none overflow-y-auto rounded-xl bg-white px-5 py-4 text-gray-700 ring-1 ring-stone-200 ring-inset prose-headings:font-semibold prose-headings:text-gray-950 prose-h2:text-[15px] prose-h3:text-sm prose-a:text-gray-950 dark:bg-neutral-950 dark:text-gray-300 dark:ring-white/10 dark:prose-invert"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: formatMarkdown sanitizes the HTML it returns
			dangerouslySetInnerHTML={{
				__html: formatMarkdown(withoutWidgets(markdown)),
			}}
		/>
	);
}

type SourceRow = { url: string; domain: string | null; title?: string | null };

/** Group citations by page (text-fragment links to the same page become extra quote links). */
function groupSources(sources: SourceRow[]) {
	const pages = new Map<string, { main: SourceRow; quotes: string[] }>();
	for (const s of sources) {
		const page = s.url.split("#")[0] ?? s.url;
		const entry = pages.get(page);
		if (!entry) pages.set(page, { main: s, quotes: [] });
		else if (s.url !== entry.main.url && !entry.quotes.includes(s.url))
			entry.quotes.push(s.url);
	}
	return Array.from(pages.values());
}

function SourceItem({ main, quotes }: { main: SourceRow; quotes: string[] }) {
	// Skip titles that only repeat the site name, e.g. "reddit" for reddit.com.
	const rawTitle = main.title?.trim() ?? "";
	const site = (main.domain ?? "").toLowerCase();
	const title =
		rawTitle &&
		rawTitle.toLowerCase() !== site &&
		!(!/\s/.test(rawTitle) && site.includes(rawTitle.toLowerCase()))
			? rawTitle
			: null;
	return (
		<li className="min-w-0 py-3 first:pt-0 last:pb-0">
			<SourceLink
				url={main.url}
				label={main.domain ?? undefined}
				className="text-gray-950 dark:text-gray-100"
			/>
			{title ? (
				<p
					className="mt-0.5 truncate text-[0.8125rem] text-gray-500 dark:text-gray-400"
					title={title}
				>
					{title}
				</p>
			) : null}
			{quotes.length > 0 ? (
				<p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
					Quoted {quotes.length + 1} times:{" "}
					{[main.url, ...quotes].map((u, i) => (
						<a
							key={u}
							href={u}
							target="_blank"
							rel="noreferrer"
							aria-label={`Quote ${i + 1} on ${main.domain ?? "this page"}`}
							className={cn(
								"mr-1 inline-block rounded-sm px-1 py-0.5 tabular-nums underline decoration-stone-300 underline-offset-2 hover:text-gray-950 hover:decoration-gray-500 dark:decoration-gray-600 dark:hover:text-gray-200",
								FOCUS,
							)}
						>
							{i + 1}
						</a>
					))}
				</p>
			) : null}
		</li>
	);
}

/** Cited sources: the first few visible, the rest behind a disclosure. */
export function SourceList({
	sources,
	shown = SOURCES_SHOWN,
}: { sources: SourceRow[]; shown?: number }) {
	const pages = groupSources(sources);
	if (pages.length === 0) {
		return (
			<p className="text-sm text-gray-500 dark:text-gray-400">
				This answer cited no sources.
			</p>
		);
	}
	const first = pages.slice(0, shown);
	const rest = pages.slice(shown);
	return (
		<div>
			<ul className="divide-y divide-stone-200 dark:divide-white/10">
				{first.map((p) => (
					<SourceItem key={p.main.url} {...p} />
				))}
			</ul>
			{rest.length > 0 ? (
				<details className="group mt-4">
					<summary
						className={cn(
							"inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-sm text-[0.8125rem] font-medium text-gray-700 select-none hover:text-gray-950 dark:text-gray-300 dark:hover:text-white [&::-webkit-details-marker]:hidden",
							FOCUS,
						)}
					>
						<ChevronDown
							className="size-4 shrink-0 -rotate-90 text-gray-500 transition-transform group-open:rotate-0 motion-reduce:transition-none"
							aria-hidden
						/>
						<span className="group-open:hidden">
							Show {rest.length} more {rest.length === 1 ? "source" : "sources"}
						</span>
						<span className="hidden group-open:inline">
							Hide {rest.length} {rest.length === 1 ? "source" : "sources"}
						</span>
					</summary>
					<ul className="mt-3 divide-y divide-stone-200 border-t border-stone-200 pt-3 dark:divide-white/10 dark:border-white/10">
						{rest.map((p) => (
							<SourceItem key={p.main.url} {...p} />
						))}
					</ul>
				</details>
			) : null}
		</div>
	);
}

function verdictSentence(r: PickedAIResult, businessName: string): string {
	const engine = engineLabel(r.engine);
	const others = r.competitors.filter((c) => !isBusiness(c, businessName));
	if (r.recommended) {
		const rank = r.position ? ` as pick #${r.position}` : "";
		return others.length
			? `${engine} recommended ${businessName}${rank}. It also named ${joinNames(others)}.`
			: `${engine} recommended ${businessName}${rank}.`;
	}
	const lead = r.businessMentioned
		? `${engine} mentioned ${businessName} but did not recommend it.`
		: `${engine} did not mention ${businessName}.`;
	return others.length ? `${lead} It recommended ${joinNames(others)}.` : lead;
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="min-w-0 px-4 first:pl-0 last:pr-0">
			<dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
			<dd className="mt-0.5 text-sm font-semibold text-gray-950 tabular-nums dark:text-gray-100">
				{value}
			</dd>
		</div>
	);
}

/** A labelled block inside the answer detail. */
function Block({ label, children }: { label: ReactNode; children: ReactNode }) {
	return (
		<div className="space-y-2.5">
			<FactLabel>{label}</FactLabel>
			{children}
		</div>
	);
}

/** Where an answer came from, in one quiet block. */
function AnswerProvenance({ result }: { result: PickedAIResult }) {
	const engine = engineLabel(result.engine);
	const day = formatDay(result.collectedAt);
	const sentence =
		result.collector === "olostep" && result.olostep
			? `Fetched from ${engine} on ${day} through Olostep${result.olostep.country ? ` (${result.olostep.country})` : ""}.`
			: result.collector === "browser"
				? `Collected from ${engine} on ${day} in a signed-in browser, because Olostep could not collect this answer.`
				: `Collected on ${day}.`;
	return (
		<div className="space-y-1.5 border-t border-stone-200 pt-4 dark:border-white/10">
			<p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
				{sentence}
			</p>
			{result.olostep?.requestId ? (
				<p className="font-mono text-[11px] break-all text-gray-500 dark:text-gray-400">
					{result.olostep.requestId}
				</p>
			) : null}
			{result.olostep?.requestUrl ? (
				<a
					href={result.olostep.requestUrl}
					target="_blank"
					rel="noreferrer"
					className={cn(
						"group inline-flex min-h-8 items-center gap-1 rounded-sm text-xs font-medium text-gray-700 underline decoration-stone-300 underline-offset-4 hover:text-gray-950 hover:decoration-gray-500 sm:min-h-0 dark:text-gray-300 dark:decoration-gray-600 dark:hover:text-white",
						FOCUS,
					)}
				>
					Ask {engine} this question yourself
					<ArrowUpRight
						className="size-3.5 text-gray-400 group-hover:text-gray-700"
						aria-hidden
					/>
				</a>
			) : null}
		</div>
	);
}

/** Everything one engine said for one question: verdict, searches, map cards, sources, full answer. */
export function AnswerDetail({
	result,
	businessName,
}: { result: PickedAIResult; businessName: string }) {
	const engine = engineLabel(result.engine);
	const outcome = outcomeOf(result);
	const searches = newSearches(result.searchTrace, result.queryText);
	const places = result.places ?? [];
	const mentioned = result.businessMentioned;
	const showPosition = result.recommended && result.position;
	const sourceCount = groupSources(result.citations).length;

	return (
		<div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-0">
			<div className="min-w-0 space-y-7 lg:pr-10">
				<div className="space-y-4">
					<OutcomeHeading
						outcome={outcome}
						position={result.position}
						caption={`${engine}'s answer for ${businessName}`}
					/>
					<p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-pretty text-gray-800 dark:text-gray-200">
						{verdictSentence(result, businessName)}
					</p>
					{questionNamesBusiness(result.queryText, businessName) ? (
						<p className="max-w-[62ch] text-[0.8125rem] leading-relaxed text-gray-500 dark:text-gray-400">
							This question names {businessName}, so a mention here is easier to
							get.
						</p>
					) : null}
					{mentioned ? (
						<dl className="flex flex-wrap divide-x divide-stone-200 dark:divide-white/10">
							{showPosition ? (
								<Metric label="Position" value={`#${result.position}`} />
							) : null}
							<Metric
								label="Visibility"
								value={`${result.analysis.presence.visibility}%`}
							/>
							<Metric
								label="Sentiment"
								value={`${result.analysis.sentiment.score}/100`}
							/>
						</dl>
					) : null}
				</div>

				{searches.length > 0 ? (
					<Block label={`What ${engine} searched before answering`}>
						<SearchList searches={searches} />
					</Block>
				) : null}

				{places.length > 0 ? (
					<Block label="Map cards shown">
						<PlaceNames places={places} businessName={businessName} />
					</Block>
				) : null}

				<details className="group">
					<DisclosureSummary>
						Read {engine}&apos;s full answer
					</DisclosureSummary>
					<AnswerBody markdown={result.rawAnswer} />
				</details>
			</div>

			<aside className="min-w-0 space-y-6 border-t border-stone-200 pt-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10 dark:border-white/10">
				<Block
					label={
						<>
							Sources {engine} cited
							{sourceCount > 0 ? (
								<span className="ml-1.5 font-normal tabular-nums">
									{sourceCount}
								</span>
							) : null}
						</>
					}
				>
					<SourceList sources={result.citations} />
				</Block>
				<AnswerProvenance result={result} />
			</aside>
		</div>
	);
}
