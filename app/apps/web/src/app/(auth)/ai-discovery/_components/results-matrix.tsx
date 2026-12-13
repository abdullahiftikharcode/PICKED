"use client";

import { ChipList, Section, Verdict } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnswerDetail } from "./answer-detail";
import { ENGINES, type EngineId, joinNames, questionLabel, verdictOf } from "./discovery-utils";

export type QuestionRow = {
	queryId: string;
	queryText: string;
	queryCategory: string;
	byEngine: Partial<Record<EngineId, PickedAIResult>>;
};

const GRID = "md:grid md:grid-cols-[minmax(0,1.45fr)_repeat(3,minmax(0,1fr))] md:gap-x-5";

const DOT: Record<string, string> = {
	good: "bg-emerald-500",
	warn: "bg-amber-500",
	bad: "bg-rose-500",
	neutral: "bg-gray-400",
};

function EngineCell({
	result,
	engineName,
	cellId,
	selected,
	onSelect,
}: {
	result?: PickedAIResult;
	engineName: string;
	cellId: string;
	selected: boolean;
	onSelect: () => void;
}) {
	if (!result) {
		return (
			<div className="flex items-center justify-between gap-3 py-3 md:block md:p-2">
				<span className="text-sm text-gray-500 md:hidden dark:text-gray-400">{engineName}</span>
				<span
					title="This engine gave no answer for this question in the latest run."
					className="text-xs text-gray-500 dark:text-gray-400"
				>
					No answer
				</span>
			</div>
		);
	}
	const verdict = verdictOf(result);
	return (
		<button
			type="button"
			data-cell={cellId}
			onClick={onSelect}
			aria-pressed={selected}
			className={cn(
				"flex w-full min-w-0 flex-col items-stretch gap-2 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white md:items-start md:rounded-lg md:p-2 md:hover:bg-stone-100/70 dark:md:hover:bg-white/5",
				selected && "md:bg-stone-100 dark:md:bg-white/10",
			)}
		>
			<span className="flex w-full items-center justify-between gap-3 md:block">
				<span className="text-sm text-gray-500 md:hidden dark:text-gray-400">{engineName}</span>
				<Verdict tone={verdict.tone}>{verdict.label}</Verdict>
			</span>
			{result.competitors.length > 0 ? (
				<span className="block space-y-1">
					<span className="block text-xs text-gray-600 dark:text-gray-400">
						{result.recommended ? "Also recommended" : "Recommended instead"}
					</span>
					<ChipList items={result.competitors} />
				</span>
			) : null}
		</button>
	);
}

/** Questions down, engines across: one verdict per answer, full answer on click. */
export function ResultsMatrix({
	rows,
	results,
	businessName,
	olostepCount,
	expectedCount,
}: {
	rows: QuestionRow[];
	results: PickedAIResult[];
	businessName: string;
	olostepCount: number;
	/** AI apps tested x questions: how many answers there could have been. */
	expectedCount: number;
}) {
	const [open, setOpen] = useState<{ queryId: string; engine: EngineId } | null>(null);
	const scrollTo = useRef<string | null>(null);

	// Links such as /ai-discovery#answer-chatgpt-q-01 (the answer strips) open that answer.
	const openFromHash = useCallback(() => {
		const match = /^#answer-(chatgpt|gemini|perplexity)-(.+)$/.exec(window.location.hash);
		if (!match) return;
		const engine = match[1] as EngineId;
		const queryId = decodeURIComponent(match[2] ?? "");
		if (!rows.some((r) => r.queryId === queryId && r.byEngine[engine])) return;
		scrollTo.current = queryId;
		setOpen({ queryId, engine });
	}, [rows]);

	useEffect(() => {
		openFromHash();
		window.addEventListener("hashchange", openFromHash);
		return () => window.removeEventListener("hashchange", openFromHash);
	}, [openFromHash]);

	useEffect(() => {
		const queryId = scrollTo.current;
		if (!queryId || open?.queryId !== queryId) return;
		scrollTo.current = null;
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		document
			.querySelector(`[data-row="${CSS.escape(queryId)}"]`)
			?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
	}, [open]);

	const collected = `${results.length} of ${Math.max(expectedCount, results.length)} answers collected`;
	const otherCount = results.length - olostepCount;

	// The answer strip above already gives the at-a-glance count; this table is the detail.
	const askedEngines = ENGINES.filter((e) => results.some((r) => r.engine === e.id)).map((e) => e.label);

	const toggleRow = (row: QuestionRow) => {
		if (open?.queryId === row.queryId) return setOpen(null);
		const first = ENGINES.find((e) => row.byEngine[e.id]);
		if (first) setOpen({ queryId: row.queryId, engine: first.id });
	};
	const selectCell = (queryId: string, engine: EngineId) => {
		setOpen((cur) => (cur?.queryId === queryId && cur.engine === engine ? null : { queryId, engine }));
	};

	return (
		<Section
			padded={false}
			title="What each AI answered"
			description={
				<>
					Each question asked of {joinNames(askedEngines)}
					{otherCount === 0 ? " through Olostep" : ""}. Open a question for the full answer and its sources.
					<span className="mt-1 block text-xs text-gray-600 tabular-nums sm:hidden dark:text-gray-400">
						{collected}
					</span>
				</>
			}
			action={
				<p className="hidden pt-0.5 text-right text-xs text-gray-600 tabular-nums sm:block dark:text-gray-400">
					{collected}
				</p>
			}
		>
			<div
				className={cn(
					"hidden border-y border-gray-100 bg-stone-50/70 px-6 py-3 sm:px-7 dark:border-white/10 dark:bg-white/[0.02]",
					GRID,
				)}
			>
				<p className="text-xs font-medium text-gray-500 lg:text-[13px] dark:text-gray-400">Question</p>
				{ENGINES.map((e) => (
					<p key={e.id} className="px-2 text-xs font-medium text-gray-500 lg:text-[13px] dark:text-gray-400">
						{e.label}
					</p>
				))}
			</div>

			<ul className="divide-y divide-gray-100 border-t border-gray-100 md:border-t-0 dark:divide-white/10 dark:border-white/10">
				{rows.map((row, index) => {
					const isOpen = open?.queryId === row.queryId;
					const panelId = `answers-${row.queryId}`;
					const active = isOpen ? row.byEngine[open.engine] : undefined;
					const answered = ENGINES.filter((e) => row.byEngine[e.id]);
					return (
						<li key={row.queryId} data-row={row.queryId} className="scroll-mt-24">
							{/* Link targets for each answer (#answer-chatgpt-q-01); not focusable, so no focus ring on arrival. */}
							{answered.map((e) => (
								<span
									key={e.id}
									id={`answer-${e.id}-${row.queryId}`}
									className="block h-0 scroll-mt-24"
									aria-hidden
								/>
							))}
							<div className={cn("px-6 py-4 sm:px-7 md:items-start md:py-3", GRID)}>
								<button
									type="button"
									onClick={() => toggleRow(row)}
									aria-expanded={isOpen}
									aria-controls={panelId}
									className="group flex w-full items-start gap-2.5 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white md:py-2"
								>
									<ChevronRight
										className={cn(
											"mt-[3px] size-4 shrink-0 text-gray-400 transition-transform group-hover:text-gray-700 motion-reduce:transition-none",
											isOpen && "rotate-90 text-gray-700",
										)}
										aria-hidden
									/>
									<span className="min-w-0">
										<span className="flex gap-2 text-xs text-gray-500 dark:text-gray-400">
											<span className="font-medium text-gray-700 tabular-nums dark:text-gray-300">
												Q{index + 1}
											</span>
											<span>{questionLabel(row.queryCategory, row.queryText, businessName)}</span>
										</span>
										<span className="mt-1 block text-[15px] leading-snug font-medium text-pretty text-gray-900 decoration-gray-300 underline-offset-4 group-hover:underline lg:text-base dark:text-gray-100">
											{row.queryText}
										</span>
									</span>
								</button>
								<div className="mt-2 divide-y divide-gray-100 pl-[26px] md:contents md:divide-y-0 dark:divide-white/10">
									{ENGINES.map((e) => (
										<EngineCell
											key={e.id}
											result={row.byEngine[e.id]}
											engineName={e.label}
											cellId={`${row.queryId}:${e.id}`}
											selected={isOpen && open.engine === e.id}
											onSelect={() => selectCell(row.queryId, e.id)}
										/>
									))}
								</div>
							</div>

							{isOpen && active ? (
								<div
									id={panelId}
									className="border-t border-gray-100 bg-stone-50/70 px-6 pt-4 pb-7 sm:px-7 dark:border-white/10 dark:bg-white/[0.02]"
								>
									{answered.length > 1 ? (
										<div
											role="tablist"
											aria-label="AI app"
											className="mb-6 flex gap-1 border-b border-gray-200/80 dark:border-white/10"
										>
											{answered.map((e) => {
												const r = row.byEngine[e.id]!;
												const selected = open.engine === e.id;
												return (
													<button
														key={e.id}
														type="button"
														role="tab"
														aria-selected={selected}
														onClick={() => setOpen({ queryId: row.queryId, engine: e.id })}
														className={cn(
															"-mb-px inline-flex min-h-9 items-center gap-2 rounded-t-md border-b-2 px-3 pt-1 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white",
															selected
																? "border-gray-900 text-gray-950 dark:border-white dark:text-white"
																: "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200",
														)}
													>
														<span className={cn("size-1.5 rounded-full", DOT[verdictOf(r).tone])} aria-hidden />
														{e.label}
													</button>
												);
											})}
										</div>
									) : null}
									<AnswerDetail result={active} businessName={businessName} />
								</div>
							) : null}
						</li>
					);
				})}
			</ul>
			{olostepCount > 0 && otherCount > 0 ? (
				<p className="border-t border-gray-100 px-6 py-4 text-xs leading-relaxed text-gray-600 sm:px-7 dark:border-white/10 dark:text-gray-400">
					{olostepCount} {olostepCount === 1 ? "answer" : "answers"} came through Olostep. The other {otherCount}{" "}
					came from a signed-in browser, because Olostep could not collect them.
				</p>
			) : null}
		</Section>
	);
}
