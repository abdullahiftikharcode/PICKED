"use client";

import { Chip, Section, Verdict } from "@/components/picked/primitives";
import type { PickedAIResult } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ChevronRight } from "lucide-react";
import {
	type KeyboardEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { AnswerDetail } from "./answer-detail";
import {
	ENGINES,
	type EngineId,
	joinNames,
	questionLabel,
	verdictOf,
} from "./discovery-utils";

export type QuestionRow = {
	queryId: string;
	queryText: string;
	queryCategory: string;
	byEngine: Partial<Record<EngineId, PickedAIResult>>;
};

const GRID =
	"md:grid md:grid-cols-[minmax(0,1.55fr)_repeat(3,minmax(0,1fr))] md:gap-x-4";
const ROW_X = "px-6 sm:px-8";

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white";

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
			<div className="flex items-center justify-between gap-3 py-3 md:block md:px-2.5 md:py-2">
				<span className="text-sm text-gray-600 md:hidden dark:text-gray-400">
					{engineName}
				</span>
				<span
					title="This AI gave no answer for this question in the latest run."
					className="text-xs text-gray-500 dark:text-gray-400"
				>
					No answer collected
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
			aria-label={`${engineName}: ${verdict.label}. Open this answer`}
			className={cn(
				"flex w-full min-w-0 flex-col items-stretch gap-2 py-3 text-left transition-colors duration-150 md:items-start md:rounded-lg md:px-2.5 md:py-2",
				"md:hover:bg-stone-100/80 dark:md:hover:bg-white/5",
				selected &&
					"md:bg-white md:shadow-[0_1px_2px_rgb(12_10_9/0.06)] md:ring-1 md:ring-stone-200 md:hover:bg-white dark:md:bg-white/10 dark:md:ring-white/10",
				FOCUS,
			)}
		>
			<span className="flex w-full items-center justify-between gap-3 md:block">
				<span className="text-sm text-gray-600 md:hidden dark:text-gray-400">
					{engineName}
				</span>
				<Verdict tone={verdict.tone}>{verdict.label}</Verdict>
			</span>
			{result.competitors.length > 0 ? (
				<span className="block space-y-1.5">
					<span className="block text-xs text-gray-500 dark:text-gray-400">
						{result.recommended ? "Also recommended" : "Recommended instead"}
						{result.competitors.length > 2 ? (
							<span className="tabular-nums">
								{" "}
								({result.competitors.length})
							</span>
						) : null}
					</span>
					{/* The first names only; the count above says how many, the open answer lists them all. */}
					<span
						className="flex flex-wrap gap-1.5"
						title={result.competitors.join(", ")}
					>
						{result.competitors.slice(0, 3).map((name, i) => (
							<Chip key={name} className={cn(i === 2 && "md:hidden")}>
								{name}
							</Chip>
						))}
					</span>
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
	const [open, setOpen] = useState<{
		queryId: string;
		engine: EngineId;
	} | null>(null);
	const scrollTo = useRef<string | null>(null);
	const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

	// Links such as /ai-discovery#answer-chatgpt-q-01 (the answer strips) open that answer.
	const openFromHash = useCallback(() => {
		const match = /^#answer-(chatgpt|gemini|perplexity)-(.+)$/.exec(
			window.location.hash,
		);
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
		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		document
			.querySelector(`[data-row="${CSS.escape(queryId)}"]`)
			?.scrollIntoView({
				block: "start",
				behavior: reduce ? "auto" : "smooth",
			});
	}, [open]);

	const collected = `${results.length} of ${Math.max(expectedCount, results.length)} answers collected`;
	const otherCount = results.length - olostepCount;

	// The answer strip above already gives the at-a-glance count; this table is the detail.
	const askedEngines = ENGINES.filter((e) =>
		results.some((r) => r.engine === e.id),
	).map((e) => e.label);

	const toggleRow = (row: QuestionRow) => {
		if (open?.queryId === row.queryId) return setOpen(null);
		const first = ENGINES.find((e) => row.byEngine[e.id]);
		if (first) setOpen({ queryId: row.queryId, engine: first.id });
	};
	const selectCell = (queryId: string, engine: EngineId) => {
		setOpen((cur) =>
			cur?.queryId === queryId && cur.engine === engine
				? null
				: { queryId, engine },
		);
	};

	/** Arrow keys move between the engine tabs of an open question. */
	const onTabKeys = (
		e: KeyboardEvent<HTMLDivElement>,
		row: QuestionRow,
		ids: EngineId[],
	) => {
		if (!open) return;
		const i = ids.indexOf(open.engine);
		const j =
			e.key === "ArrowRight"
				? (i + 1) % ids.length
				: e.key === "ArrowLeft"
					? (i - 1 + ids.length) % ids.length
					: e.key === "Home"
						? 0
						: e.key === "End"
							? ids.length - 1
							: null;
		if (j === null) return;
		e.preventDefault();
		const next = ids[j];
		if (!next) return;
		setOpen({ queryId: row.queryId, engine: next });
		tabRefs.current[`${row.queryId}:${next}`]?.focus();
	};

	return (
		<Section
			padded={false}
			title="What each AI answered"
			description={
				<>
					Every question, asked of {joinNames(askedEngines)}
					{otherCount === 0 ? " through Olostep" : ""}. Open a question to read
					the answer and the sources behind it.
					<span className="mt-1 block text-xs text-gray-500 tabular-nums sm:hidden dark:text-gray-400">
						{collected}
					</span>
				</>
			}
			action={
				<p className="hidden pt-1 text-right text-xs text-gray-500 tabular-nums sm:block dark:text-gray-400">
					{collected}
				</p>
			}
		>
			<div
				className={cn(
					"hidden border-t border-stone-200 py-2.5 text-xs font-medium text-gray-500 dark:border-white/10 dark:text-gray-400",
					ROW_X,
					GRID,
				)}
				aria-hidden
			>
				<p className="pl-[26px]">Question</p>
				{ENGINES.map((e) => (
					<p key={e.id} className="px-2.5">
						{e.label}
					</p>
				))}
			</div>

			<ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
				{rows.map((row, index) => {
					const isOpen = open?.queryId === row.queryId;
					const panelId = `answers-${row.queryId}`;
					const active = isOpen ? row.byEngine[open.engine] : undefined;
					const answered = ENGINES.filter((e) => row.byEngine[e.id]);
					return (
						<li
							key={row.queryId}
							data-row={row.queryId}
							className="scroll-mt-24"
						>
							{/* Link targets for each answer (#answer-chatgpt-q-01); not focusable, so no focus ring on arrival. */}
							{answered.map((e) => (
								<span
									key={e.id}
									id={`answer-${e.id}-${row.queryId}`}
									className="block h-0 scroll-mt-24"
									aria-hidden
								/>
							))}
							<div
								className={cn(
									"py-4 transition-colors duration-150 md:items-start md:py-3",
									isOpen
										? "bg-stone-50 dark:bg-white/[0.03]"
										: "hover:bg-stone-50/70 dark:hover:bg-white/[0.02]",
									ROW_X,
									GRID,
								)}
							>
								<button
									type="button"
									onClick={() => toggleRow(row)}
									aria-expanded={isOpen}
									aria-controls={panelId}
									className={cn(
										"group flex w-full items-start gap-2.5 rounded-lg text-left md:py-2",
										FOCUS,
									)}
								>
									<ChevronRight
										className={cn(
											"mt-[3px] size-4 shrink-0 text-gray-400 transition-transform duration-150 group-hover:text-gray-700 motion-reduce:transition-none",
											isOpen && "rotate-90 text-gray-700",
										)}
										aria-hidden
									/>
									<span className="min-w-0">
										<span className="flex gap-2 text-xs text-gray-500 dark:text-gray-400">
											<span className="font-medium text-gray-700 tabular-nums dark:text-gray-300">
												Q{index + 1}
											</span>
											<span>
												{questionLabel(
													row.queryCategory,
													row.queryText,
													businessName,
												)}
											</span>
										</span>
										<span className="mt-1 block text-[0.9375rem] leading-snug font-medium text-pretty text-gray-950 decoration-stone-300 underline-offset-4 group-hover:underline dark:text-gray-100">
											{row.queryText}
										</span>
									</span>
								</button>
								<div className="mt-3 divide-y divide-stone-200 pl-[26px] md:contents md:divide-y-0 dark:divide-white/10">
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
									className="border-t border-stone-200 bg-stone-50 dark:border-white/10 dark:bg-white/[0.03]"
								>
									{answered.length > 1 ? (
										<div
											role="tablist"
											aria-label="AI app"
											onKeyDown={(e) =>
												onTabKeys(
													e,
													row,
													answered.map((a) => a.id),
												)
											}
											className={cn(
												"flex gap-5 border-b border-stone-200 dark:border-white/10",
												ROW_X,
											)}
										>
											{answered.map((e) => {
												const r = row.byEngine[e.id]!;
												const selected = open.engine === e.id;
												return (
													<button
														key={e.id}
														ref={(el) => {
															tabRefs.current[`${row.queryId}:${e.id}`] = el;
														}}
														type="button"
														role="tab"
														id={`tab-${row.queryId}-${e.id}`}
														aria-selected={selected}
														aria-controls={`${panelId}-panel`}
														tabIndex={selected ? 0 : -1}
														onClick={() =>
															setOpen({ queryId: row.queryId, engine: e.id })
														}
														className={cn(
															"-mb-px inline-flex h-11 items-center gap-2 border-b-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white",
															selected
																? "border-gray-950 text-gray-950 dark:border-white dark:text-white"
																: "border-transparent text-gray-500 hover:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100",
														)}
													>
														<span
															className={cn(
																"size-1.5 rounded-full",
																DOT[verdictOf(r).tone],
															)}
															aria-hidden
														/>
														{e.label}
														<span className="sr-only">
															, {verdictOf(r).label}
														</span>
													</button>
												);
											})}
										</div>
									) : null}
									<div
										id={`${panelId}-panel`}
										role={answered.length > 1 ? "tabpanel" : undefined}
										aria-labelledby={
											answered.length > 1
												? `tab-${row.queryId}-${open.engine}`
												: undefined
										}
										className={cn("pt-6 pb-8 sm:pt-7", ROW_X)}
									>
										<AnswerDetail result={active} businessName={businessName} />
									</div>
								</div>
							) : null}
						</li>
					);
				})}
			</ul>
			{olostepCount > 0 && otherCount > 0 ? (
				<p
					className={cn(
						"border-t border-stone-200 py-4 text-xs leading-relaxed text-gray-500 dark:border-white/10 dark:text-gray-400",
						ROW_X,
					)}
				>
					{olostepCount} {olostepCount === 1 ? "answer" : "answers"} came
					through Olostep. The other {otherCount} came from a signed-in browser,
					because Olostep could not collect them.
				</p>
			) : null}
		</Section>
	);
}
