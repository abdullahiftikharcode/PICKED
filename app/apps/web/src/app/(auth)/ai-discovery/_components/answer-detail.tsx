"use client";

import { SourceLink, Verdict } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { cn, formatMarkdown } from "@picked/utils";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
	engineLabel,
	formatDay,
	isBusiness,
	joinNames,
	newSearches,
	questionNamesBusiness,
	verdictOf,
} from "./discovery-utils";

const SOURCES_SHOWN = 6;

/** Small sentence-case label above a fact. */
export function FactLabel({ children }: { children: ReactNode }) {
	return <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{children}</p>;
}

/** Map-card names, with the business itself highlighted when the engine showed it. */
export function PlaceNames({ places, businessName }: { places: string[]; businessName: string }) {
	return (
		<span>
			{places.map((place, i) => (
				<span key={place}>
					{i > 0 ? ", " : ""}
					<span
						className={cn(
							isBusiness(place, businessName)
								? "font-medium text-emerald-700 dark:text-emerald-400"
								: "text-gray-700 dark:text-gray-300",
						)}
					>
						{place}
					</span>
				</span>
			))}
		</span>
	);
}

/** "Disclosure" summary row, styled once for every <details> on the page. */
export function DisclosureSummary({ children }: { children: ReactNode }) {
	return (
		<summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-medium text-gray-700 select-none hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white sm:min-h-8 dark:text-gray-300 dark:hover:text-white [&::-webkit-details-marker]:hidden">
			<ChevronDown
				className="size-4 shrink-0 -rotate-90 text-gray-400 transition-transform group-open:rotate-0 motion-reduce:transition-none"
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
			className="prose prose-sm prose-stone mt-3 max-h-[28rem] max-w-none overflow-y-auto rounded-xl bg-white px-5 py-4 text-gray-700 ring-1 ring-gray-200/70 ring-inset prose-headings:font-semibold prose-headings:text-gray-900 prose-h2:text-[15px] prose-h3:text-sm prose-a:text-gray-900 dark:bg-neutral-950 dark:text-gray-300 dark:ring-white/10 dark:prose-invert"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: formatMarkdown sanitizes the HTML it returns
			dangerouslySetInnerHTML={{ __html: formatMarkdown(withoutWidgets(markdown)) }}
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
		else if (s.url !== entry.main.url && !entry.quotes.includes(s.url)) entry.quotes.push(s.url);
	}
	return Array.from(pages.values());
}

function SourceItem({ main, quotes }: { main: SourceRow; quotes: string[] }) {
	// Skip titles that only repeat the site name, e.g. "reddit" for reddit.com.
	const rawTitle = main.title?.trim() ?? "";
	const site = (main.domain ?? "").toLowerCase();
	const title =
		rawTitle && rawTitle.toLowerCase() !== site && !(!/\s/.test(rawTitle) && site.includes(rawTitle.toLowerCase()))
			? rawTitle
			: null;
	return (
		<li className="min-w-0 py-2.5">
			<SourceLink url={main.url} label={main.domain ?? undefined} />
			{title ? (
				<p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400" title={title}>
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
						className="mr-1 inline-block rounded-sm px-1 py-0.5 underline decoration-gray-300 underline-offset-2 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white dark:decoration-gray-600 dark:hover:text-gray-200"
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
export function SourceList({ sources, shown = SOURCES_SHOWN }: { sources: SourceRow[]; shown?: number }) {
	const pages = groupSources(sources);
	if (pages.length === 0) {
		return <p className="pt-2 text-sm text-gray-500 dark:text-gray-400">No sources cited.</p>;
	}
	const first = pages.slice(0, shown);
	const rest = pages.slice(shown);
	return (
		<div>
			<ul className="divide-y divide-gray-100 dark:divide-white/10">
				{first.map((p) => (
					<SourceItem key={p.main.url} {...p} />
				))}
			</ul>
			{rest.length > 0 ? (
				<details className="group mt-1">
					<DisclosureSummary>
						Show {rest.length} more {rest.length === 1 ? "source" : "sources"}
					</DisclosureSummary>
					<ul className="mt-1 divide-y divide-gray-100 dark:divide-white/10">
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
		<span className="whitespace-nowrap">
			{label} <span className="font-medium text-gray-900 tabular-nums dark:text-gray-100">{value}</span>
		</span>
	);
}

/** Everything one engine said for one question: verdict, searches, map cards, sources, full answer. */
export function AnswerDetail({ result, businessName }: { result: PickedAIResult; businessName: string }) {
	const engine = engineLabel(result.engine);
	const verdict = verdictOf(result);
	const searches = newSearches(result.searchTrace, result.queryText);
	const places = result.places ?? [];
	const mentioned = result.businessMentioned;
	const showPosition = result.recommended && result.position;

	return (
		<div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-12">
			<div className="min-w-0 space-y-6">
				<div className="space-y-3">
					<Verdict tone={verdict.tone}>{verdict.label}</Verdict>
					<p className="max-w-[62ch] text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">
						{verdictSentence(result, businessName)}
					</p>
					{questionNamesBusiness(result.queryText, businessName) ? (
						<p className="max-w-[62ch] text-xs text-gray-600 dark:text-gray-400">
							This question names {businessName}, so a mention here is easier to get.
						</p>
					) : null}
					{mentioned ? (
						<p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-400">
							{showPosition ? <Metric label="Position" value={`#${result.position}`} /> : null}
							<Metric label="Visibility" value={`${result.analysis.presence.visibility}%`} />
							<Metric label="Sentiment" value={`${result.analysis.sentiment.score}/100`} />
						</p>
					) : null}
				</div>

				{searches.length > 0 ? (
					<div className="space-y-1.5">
						<FactLabel>What {engine} searched before answering</FactLabel>
						{searches.map((q) => (
							<p key={q} className="text-sm font-medium text-gray-900 dark:text-gray-100">
								&ldquo;{q}&rdquo;
							</p>
						))}
					</div>
				) : null}

				{places.length > 0 ? (
					<div className="space-y-1.5">
						<FactLabel>Map cards shown</FactLabel>
						<p className="text-sm leading-relaxed">
							<PlaceNames places={places} businessName={businessName} />
						</p>
					</div>
				) : null}

				<details className="group">
					<DisclosureSummary>Read {engine}&apos;s full answer</DisclosureSummary>
					<AnswerBody markdown={result.rawAnswer} />
				</details>
			</div>

			<div className="min-w-0 space-y-4">
				<div>
					<FactLabel>
						Sources {engine} cited
						{result.citations.length > 0 ? (
							<span className="ml-1.5 font-normal tabular-nums">({result.citations.length})</span>
						) : null}
					</FactLabel>
					<SourceList sources={result.citations} />
				</div>
				<div className="space-y-1 border-t border-gray-100 pt-3 dark:border-white/10">
					<p className="text-xs text-gray-600 dark:text-gray-400">
						{result.collector === "olostep" && result.olostep
							? `Fetched from ${engine} on ${formatDay(result.collectedAt)} through Olostep${result.olostep.country ? ` (${result.olostep.country})` : ""}`
							: result.collector === "browser"
								? `Collected from ${engine} on ${formatDay(result.collectedAt)} in a signed-in browser. Olostep could not collect this answer.`
								: `Collected on ${formatDay(result.collectedAt)}`}
					</p>
					{result.olostep?.requestId ? (
						<p className="font-mono text-xs text-gray-500 dark:text-gray-400">{result.olostep.requestId}</p>
					) : null}
					{result.olostep?.requestUrl ? (
						<a
							href={result.olostep.requestUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-block rounded-sm py-1.5 text-xs text-gray-500 underline decoration-gray-300 underline-offset-4 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white sm:py-0 dark:text-gray-400 dark:decoration-gray-600 dark:hover:text-white"
						>
							Ask {engine} this question yourself
						</a>
					) : null}
				</div>
			</div>
		</div>
	);
}
