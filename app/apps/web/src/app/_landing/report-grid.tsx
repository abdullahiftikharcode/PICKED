"use client";

import { Fragment, type KeyboardEvent, useRef, useState } from "react";
import type { Engine, LandingTile } from "./data";
import { AnswerTile, FOCUS, TileLegend, cx } from "./ui";

/**
 * The 3 x 6 answer grid beside the six questions. Pointing at (or tabbing to) an answer lights up its
 * question, and pointing at a question lights up its three answers. Nothing moves: only colour and opacity change.
 */

type Spot = { col: number; idx: number | null };

function ordinal(n: number): string {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

function statusText(t: LandingTile | undefined): string {
	if (!t || t.status === "none") return "no answer collected";
	if (t.status === "recommended")
		return `recommended${t.rank ? `, ranked ${ordinal(t.rank)}` : ""}`;
	if (t.status === "mentioned")
		return `named${t.rank ? ` ${ordinal(t.rank)}` : ""}, not recommended`;
	return "left out";
}

function tileText(
	engine: string,
	n: number,
	t: LandingTile | undefined,
): string {
	return `${engine}, question ${n}: ${statusText(t)}`;
}

/** Highlight strip behind one column, sm and up. Cells extend into half the row gap so the strip reads as one piece. */
function Strip({ on, edge }: { on: boolean; edge: "top" | "mid" | "bottom" }) {
	return (
		<span
			aria-hidden
			className={cx(
				"-inset-x-1 lg:-inset-x-1.5 pointer-events-none absolute hidden bg-stone-100 transition-opacity duration-150 sm:block",
				edge === "top" && "-top-2 -bottom-[5px] lg:-bottom-1.5 rounded-t-xl",
				edge === "mid" && "-top-[5px] -bottom-[5px] lg:-top-1.5 lg:-bottom-1.5",
				edge === "bottom" && "-top-[5px] -bottom-2 lg:-top-1.5 rounded-b-xl",
				on ? "opacity-100" : "opacity-0",
			)}
		/>
	);
}

export function ReportGrid({
	engines,
	questions,
	tiles,
	businessName,
}: {
	engines: Array<{ id: Engine; label: string }>;
	questions: Array<{ id: string; n: number; text: string }>;
	tiles: LandingTile[];
	businessName: string;
}) {
	const [hover, setHover] = useState<Spot | null>(null);
	const [focus, setFocus] = useState<Spot | null>(null);
	const [cursor, setCursor] = useState(0);
	const refs = useRef<Array<HTMLButtonElement | null>>([]);

	const cols = questions.length;
	const rows = engines.length;
	const byKey = new Map(tiles.map((t) => [`${t.engine}:${t.queryId}`, t]));
	const active = hover ?? focus;
	const col = active?.col ?? null;

	const readout = ((): {
		tile: LandingTile | null;
		title: string;
		detail: string;
	} => {
		const q = active ? questions[active.col] : undefined;
		if (!active || !q) {
			return {
				tile: null,
				title: "Select an answer",
				detail: `Each tile is one AI app's answer to one of the ${cols} questions.`,
			};
		}
		const detail = `Question ${q.n}: \u201c${q.text}\u201d`;
		if (active.idx != null) {
			const e = engines[Math.floor(active.idx / cols)];
			const t = e ? byKey.get(`${e.id}:${q.id}`) : undefined;
			const text = statusText(t);
			return { tile: t ?? null, title: `${e?.label ?? ""}: ${text}`, detail };
		}
		const picked = engines.filter(
			(e) => byKey.get(`${e.id}:${q.id}`)?.status === "recommended",
		).length;
		const by =
			picked === 0
				? `none of the ${rows} AI apps`
				: picked === rows
					? `all ${rows} AI apps`
					: `${picked} of ${rows} AI apps`;
		return {
			tile: null,
			title: `${businessName} recommended by ${by}`,
			detail,
		};
	})();

	function onKey(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
		const r = Math.floor(idx / cols);
		const c = idx % cols;
		const next: Record<string, number> = {
			ArrowRight: r * cols + Math.min(cols - 1, c + 1),
			ArrowLeft: r * cols + Math.max(0, c - 1),
			ArrowDown: Math.min(rows - 1, r + 1) * cols + c,
			ArrowUp: Math.max(0, r - 1) * cols + c,
			Home: r * cols,
			End: r * cols + cols - 1,
		};
		const to = next[e.key];
		if (to === undefined) return;
		e.preventDefault();
		setCursor(to);
		refs.current[to]?.focus();
	}

	const engineNames = engines.map((e) => e.label).join(", ");

	return (
		<div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
			<div className="flex flex-col lg:border-stone-200 lg:border-r lg:pr-12 lg:pb-px">
				<div
					role="group"
					aria-label={`${tiles.length} answers from ${engineNames}, one per question. Use the arrow keys to move between answers.`}
					onMouseLeave={() => setHover(null)}
					className="grid grid-cols-[repeat(6,2.75rem)] justify-between gap-y-2 sm:grid-cols-[6.5rem_repeat(6,2.75rem)] sm:justify-start sm:gap-x-2.5 sm:gap-y-2.5 lg:grid-cols-[7rem_repeat(6,3.5rem)] lg:gap-x-3 lg:gap-y-3"
				>
					<div
						aria-hidden
						className="hidden items-end pb-1 text-[13px] text-gray-600 sm:flex"
					>
						Question
					</div>
					{questions.map((q, c) => (
						<div
							key={q.id}
							aria-hidden
							onMouseEnter={() => setHover({ col: c, idx: null })}
							className="relative flex justify-center pb-1"
						>
							<Strip on={col === c} edge="top" />
							<span
								className={cx(
									"relative inline-flex size-6 items-center justify-center rounded-full font-medium text-[13px] tabular-nums transition-colors duration-150",
									col === c ? "bg-gray-950 text-white" : "text-gray-600",
								)}
							>
								{q.n}
							</span>
						</div>
					))}
					{engines.map((e, r) => (
						<Fragment key={e.id}>
							<div className="col-span-6 mt-3 font-medium text-gray-950 text-sm sm:col-span-1 sm:mt-0 sm:self-center">
								{e.label}
							</div>
							{questions.map((q, c) => {
								const idx = r * cols + c;
								const t = byKey.get(`${e.id}:${q.id}`);
								const status = t?.status ?? "none";
								return (
									<div key={q.id} className="relative flex justify-center">
										<Strip
											on={col === c}
											edge={r === rows - 1 ? "bottom" : "mid"}
										/>
										<button
											ref={(el) => {
												refs.current[idx] = el;
											}}
											type="button"
											tabIndex={idx === cursor ? 0 : -1}
											aria-label={tileText(e.label, q.n, t)}
											aria-describedby={`report-q-${q.id}`}
											onMouseEnter={() => setHover({ col: c, idx })}
											onFocus={() => {
												setCursor(idx);
												setFocus({ col: c, idx });
											}}
											onBlur={() => setFocus(null)}
											onClick={() => setFocus({ col: c, idx })}
											onKeyDown={(ev) => onKey(ev, idx)}
											className={cx(
												"relative flex cursor-default rounded-[10px] transition-opacity duration-150 lg:rounded-xl",
												FOCUS,
												col !== null && col !== c && "opacity-35",
											)}
										>
											<span className="flex lg:hidden">
												<AnswerTile status={status} rank={t?.rank} size="md" />
											</span>
											<span className="hidden lg:flex">
												<AnswerTile status={status} rank={t?.rank} size="lg" />
											</span>
										</button>
									</div>
								);
							})}
						</Fragment>
					))}
				</div>

				<TileLegend className="mt-7" />

				<div
					aria-hidden
					className="mt-6 rounded-xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200 lg:mt-auto"
				>
					<p className="flex items-center gap-2 font-medium text-[13px] text-gray-950 sm:text-sm">
						{readout.tile ? (
							<AnswerTile
								status={readout.tile.status}
								rank={readout.tile.rank}
								size="xs"
							/>
						) : null}
						<span className="min-w-0 truncate">{readout.title}</span>
					</p>
					<p className="mt-0.5 line-clamp-2 min-h-10 text-[13px] text-gray-600 leading-5 sm:text-sm">
						{readout.detail}
					</p>
				</div>
			</div>

			<div className="mt-8 border-stone-200 border-t pt-7 lg:mt-0 lg:border-t-0 lg:pt-0 lg:pl-12">
				<h3 className="font-medium text-[15px] text-gray-950">
					The {questions.length} questions
				</h3>
				<ol
					role="list"
					className="-mx-3 mt-3"
					onMouseLeave={() => setHover(null)}
				>
					{questions.map((q, c) => (
						<li
							key={q.id}
							onMouseEnter={() => setHover({ col: c, idx: null })}
							className={cx(
								"flex gap-3 rounded-xl px-3 py-1.5 transition-colors duration-150",
								col === c && "bg-stone-100",
							)}
						>
							<span
								className={cx(
									"mt-px inline-flex size-6 shrink-0 items-center justify-center rounded-full font-medium text-[13px] tabular-nums transition-colors duration-150",
									col === c
										? "bg-gray-950 text-white"
										: "bg-stone-100 text-gray-700",
								)}
							>
								{q.n}
							</span>
							<p
								id={`report-q-${q.id}`}
								className={cx(
									"pt-0.5 text-sm leading-5 transition-colors duration-150",
									col === c ? "text-gray-950" : "text-gray-700",
								)}
							>
								{q.text}
							</p>
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}
