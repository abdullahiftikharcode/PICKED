"use client";

import { LoaderCircle, Pause, Play } from "lucide-react";
import {
	type CSSProperties,
	type FocusEvent,
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReplayExample } from "./data";
import { AnswerTile, cx } from "./ui";

/**
 * The hero's product moment: three real answers from the SMASH run, replayed one after another.
 * A customer question types in, the AI reads sources, its opening sentence and ranked list appear,
 * then PICKED's verdict for the business. Everything is derived from one clock (`t`, in ms) per
 * example, so pausing, tab switches and reduced motion are all "set t" operations.
 */

export interface ReplayItem extends ReplayExample {
	/** How this answer was collected: through Olostep, or in a signed-in browser. */
	collector: "olostep" | "browser" | null;
}

const MAX_ROWS = 7;
const READING_MS = 700;
const ROW_MS = 240;
const HOLD_MS = 3500;
const LEAVE_MS = 240;
/** After the pointer or focus leaves the frame, wait at least this long before moving on. */
const RESUME_MS = 1600;

interface Plan {
	/** chars[k] = time at which k + 1 characters of the question are visible. */
	chars: number[];
	reading: number;
	excerpt: number;
	list: number;
	rows: number[];
	extra: number | null;
	verdict: number;
	end: number;
}

interface Frame {
	chars: number;
	caret: boolean;
	answer: boolean;
	reading: boolean;
	excerpt: boolean;
	list: boolean;
	rows: number;
	extra: boolean;
	verdict: boolean;
	leaving: boolean;
}

interface Layout {
	rows: Array<{ rank: number; name: string }>;
	more: number;
}

function ordinal(n: number): string {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

function verdictTitle(ex: ReplayItem): string {
	if (ex.status === "recommended")
		return ex.rank ? `Recommended #${ex.rank}` : "Recommended";
	if (ex.status === "mentioned")
		return ex.rank
			? `Named ${ordinal(ex.rank)}, not recommended`
			: "Named, not recommended";
	return "Left out";
}

/** At most 7 rows; if the business sits further down a long list, it takes the last visible row. */
function layoutFor(ex: ReplayItem, business: string): Layout {
	const all = ex.names.map((name, i) => ({ rank: i + 1, name }));
	if (all.length <= MAX_ROWS) return { rows: all, more: 0 };
	const at = ex.names.indexOf(business);
	const own = all[at];
	const rows =
		at >= MAX_ROWS && own
			? [...all.slice(0, MAX_ROWS - 1), own]
			: all.slice(0, MAX_ROWS);
	return { rows, more: all.length - rows.length };
}

function makePlan(ex: ReplayItem, layout: Layout): Plan {
	const chars: number[] = [];
	let t = 160;
	for (let i = 0; i < ex.question.length; i++) {
		const prev = ex.question[i - 1];
		// About 22 ms a character, a little slower after spaces and punctuation, so it reads as typing.
		t +=
			prev === " "
				? 30
				: prev === "," || prev === "." || prev === "?"
					? 90
					: 17 + ((i * 7) % 6);
		chars.push(t);
	}
	const reading = t + 320;
	const excerpt = reading + READING_MS;
	const list = excerpt + 560;
	const rows = layout.rows.map((_, i) => list + 180 + i * ROW_MS);
	const last = rows.at(-1) ?? list;
	const extra = layout.more > 0 || ex.status === "missing" ? last + 420 : null;
	const verdict = (extra ?? last) + 520;
	return {
		chars,
		reading,
		excerpt,
		list,
		rows,
		extra,
		verdict,
		end: verdict + HOLD_MS,
	};
}

function frameAt(p: Plan, t: number, leaving: boolean): Frame {
	let chars = 0;
	while (chars < p.chars.length && (p.chars[chars] ?? 0) <= t) chars++;
	let rows = 0;
	while (rows < p.rows.length && (p.rows[rows] ?? 0) <= t) rows++;
	return {
		chars,
		caret: t < p.reading,
		answer: t >= p.reading,
		reading: t >= p.reading && t < p.excerpt,
		excerpt: t >= p.excerpt,
		list: t >= p.list,
		rows,
		extra: p.extra !== null && t >= p.extra,
		verdict: t >= p.verdict,
		leaving,
	};
}

function sameFrame(a: Frame, b: Frame): boolean {
	return (
		a.chars === b.chars &&
		a.caret === b.caret &&
		a.answer === b.answer &&
		a.reading === b.reading &&
		a.excerpt === b.excerpt &&
		a.list === b.list &&
		a.rows === b.rows &&
		a.extra === b.extra &&
		a.verdict === b.verdict &&
		a.leaving === b.leaving
	);
}

export function AnswerReplay({
	examples,
	business,
	checkedOn,
}: {
	examples: ReplayItem[];
	business: string;
	checkedOn: string;
}) {
	const uid = useId();
	const layouts = useMemo(
		() => examples.map((ex) => layoutFor(ex, business)),
		[examples, business],
	);
	const plans = useMemo(
		() => examples.map((ex, i) => makePlan(ex, layouts[i] as Layout)),
		[examples, layouts],
	);
	const first = plans[0] as Plan;

	// Server render and first client render: the first answer, complete. No flash, no hydration mismatch.
	const [view, setView] = useState(() => ({
		index: 0,
		run: 0,
		frame: frameAt(first, first.verdict, false),
	}));
	const [auto, setAuto] = useState(true);

	const indexRef = useRef(0);
	const runRef = useRef(0);
	const tRef = useRef(first.verdict);
	const autoRef = useRef(true);
	const hoverRef = useRef(false);
	const focusRef = useRef(false);
	const hiddenRef = useRef(false);
	const offscreenRef = useRef(false);
	const reducedRef = useRef(false);
	const kickRef = useRef<() => void>(() => {});
	const rootRef = useRef<HTMLDivElement>(null);
	const barsRef = useRef<Array<HTMLSpanElement | null>>([]);
	const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);

	const paint = useCallback(() => {
		const i = indexRef.current;
		const p = plans[i] as Plan;
		const t = tRef.current;
		const held = !autoRef.current || hoverRef.current || focusRef.current;
		const frame = frameAt(p, t, !held && t >= p.end - LEAVE_MS);
		const run = runRef.current;
		setView((prev) =>
			prev.index === i && prev.run === run && sameFrame(prev.frame, frame)
				? prev
				: { index: i, run, frame },
		);
		// The active tab's underline doubles as the autoplay progress bar; full when not autoplaying.
		barsRef.current.forEach((el, k) => {
			if (el)
				el.style.transform =
					k === i && autoRef.current ? `scaleX(${Math.min(1, t / p.end)})` : "";
		});
	}, [plans]);

	useEffect(() => {
		let raf: number | null = null;
		let last = 0;

		const step = (now: number) => {
			raf = null;
			const dt = Math.min(64, Math.max(0, now - last));
			last = now;
			if (hiddenRef.current || offscreenRef.current) return;
			const p = plans[indexRef.current] as Plan;
			const held = !autoRef.current || hoverRef.current || focusRef.current;
			let t = tRef.current + dt;
			let keepGoing = true;
			if (held && t >= p.verdict) {
				// Let the current answer finish, then hold it.
				t = Math.max(tRef.current, p.verdict);
				keepGoing = false;
			} else if (t >= p.end) {
				indexRef.current = (indexRef.current + 1) % plans.length;
				runRef.current += 1;
				t = 0;
			}
			tRef.current = t;
			paint();
			if (keepGoing) raf = requestAnimationFrame(step);
		};
		const kick = () => {
			if (raf !== null) return;
			last = performance.now();
			raf = requestAnimationFrame(step);
		};
		kickRef.current = kick;

		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		const applyMotion = () => {
			reducedRef.current = motion.matches;
			if (!motion.matches) return;
			autoRef.current = false;
			setAuto(false);
			tRef.current = Math.max(
				tRef.current,
				(plans[indexRef.current] as Plan).verdict,
			);
			paint();
		};
		applyMotion();
		motion.addEventListener("change", applyMotion);

		const onVisibility = () => {
			hiddenRef.current = document.visibilityState === "hidden";
			if (!hiddenRef.current) kick();
		};
		onVisibility();
		document.addEventListener("visibilitychange", onVisibility);

		const io = new IntersectionObserver(([entry]) => {
			offscreenRef.current = !entry?.isIntersecting;
			if (entry?.isIntersecting) kick();
		});
		if (rootRef.current) io.observe(rootRef.current);

		kick();
		return () => {
			if (raf !== null) cancelAnimationFrame(raf);
			kickRef.current = () => {};
			motion.removeEventListener("change", applyMotion);
			document.removeEventListener("visibilitychange", onVisibility);
			io.disconnect();
		};
	}, [plans, paint]);

	const select = (i: number) => {
		autoRef.current = false;
		setAuto(false);
		indexRef.current = i;
		runRef.current += 1;
		tRef.current = reducedRef.current ? (plans[i] as Plan).verdict : 0;
		paint();
		kickRef.current();
	};

	const toggle = () => {
		const i = indexRef.current;
		const p = plans[i] as Plan;
		if (autoRef.current) {
			autoRef.current = false;
			setAuto(false);
			tRef.current = Math.max(tRef.current, p.verdict);
		} else {
			autoRef.current = true;
			setAuto(true);
			if (tRef.current >= p.verdict) {
				indexRef.current = (i + 1) % plans.length;
				runRef.current += 1;
				tRef.current = 0;
			}
		}
		paint();
		kickRef.current();
	};

	const resume = () => {
		const p = plans[indexRef.current] as Plan;
		if (tRef.current > p.verdict)
			tRef.current = Math.max(
				p.verdict,
				Math.min(tRef.current, p.end - RESUME_MS),
			);
		paint();
		kickRef.current();
	};

	const onTabKeys = (e: KeyboardEvent<HTMLDivElement>) => {
		const n = examples.length;
		const i = indexRef.current;
		const j =
			e.key === "ArrowRight"
				? (i + 1) % n
				: e.key === "ArrowLeft"
					? (i - 1 + n) % n
					: e.key === "Home"
						? 0
						: e.key === "End"
							? n - 1
							: null;
		if (j === null) return;
		e.preventDefault();
		select(j);
		tabsRef.current[j]?.focus();
	};

	const onPointerEnter = (e: PointerEvent<HTMLDivElement>) => {
		if (e.pointerType === "mouse") hoverRef.current = true;
	};
	const onPointerLeave = (e: PointerEvent<HTMLDivElement>) => {
		if (e.pointerType !== "mouse") return;
		hoverRef.current = false;
		resume();
	};
	// Only keyboard focus holds the replay; a mouse click on a button would otherwise keep it paused forever.
	const onFocus = (e: FocusEvent<HTMLDivElement>) => {
		if (e.target.matches(":focus-visible")) focusRef.current = true;
	};
	const onBlur = (e: FocusEvent<HTMLDivElement>) => {
		if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
		focusRef.current = false;
		resume();
	};

	const ghosts = useMemo(
		() =>
			examples.map((ex, k) => (
				<AnswerBody
					key={ex.engine}
					ex={ex}
					layout={layouts[k] as Layout}
					frame={frameAt(plans[k] as Plan, (plans[k] as Plan).verdict, false)}
					business={business}
					animate={false}
					className="invisible"
				/>
			)),
		[examples, layouts, plans, business],
	);

	const { index, run, frame } = view;
	const ex = examples[index] as ReplayItem;
	const title = verdictTitle(ex);
	const panelId = `${uid}-panel`;

	return (
		<figure className="relative">
			<div
				ref={rootRef}
				role="region"
				aria-label={`Replay of real AI answers about ${business}`}
				onPointerEnter={onPointerEnter}
				onPointerLeave={onPointerLeave}
				onFocus={onFocus}
				onBlur={onBlur}
				className="overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_-24px_rgb(12_10_9/0.25)] ring-1 ring-stone-200"
			>
				<div className="flex h-12 items-stretch justify-between border-stone-200 border-b pr-2.5 pl-2 sm:pl-3">
					<div
						role="tablist"
						aria-label="AI assistant"
						className="flex"
						onKeyDown={onTabKeys}
					>
						{examples.map((t, i) => {
							const selected = i === index;
							return (
								<button
									key={t.engine}
									ref={(el) => {
										tabsRef.current[i] = el;
									}}
									type="button"
									role="tab"
									id={`${uid}-tab-${i}`}
									aria-selected={selected}
									aria-controls={panelId}
									tabIndex={selected ? 0 : -1}
									onClick={() => select(i)}
									className={cx(
										"relative px-3 font-medium text-sm transition-colors duration-150",
										"rounded-lg focus-visible:outline-2 focus-visible:outline-gray-950 focus-visible:outline-solid focus-visible:outline-offset-[-6px]",
										selected
											? "text-gray-950"
											: "text-gray-500 hover:text-gray-950",
									)}
								>
									{t.engineLabel}
									<span
										aria-hidden
										className={cx(
											"-bottom-px absolute inset-x-3 h-0.5 overflow-hidden rounded-full bg-stone-200",
											!selected && "opacity-0",
										)}
									>
										<span
											ref={(el) => {
												barsRef.current[i] = el;
											}}
											className="absolute inset-0 origin-left rounded-full bg-gray-950"
										/>
									</span>
								</button>
							);
						})}
					</div>
					<div className="flex items-center">
						<button
							type="button"
							onClick={toggle}
							aria-label={auto ? "Pause replay" : "Play replay"}
							className={cx(
								"relative grid size-8 place-items-center rounded-full text-gray-500 transition-colors duration-150 hover:bg-stone-100 hover:text-gray-950 motion-reduce:hidden",
								"after:-inset-1.5 after:absolute",
								"focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-gray-950 focus-visible:outline-solid",
							)}
						>
							{auto ? (
								<Pause
									aria-hidden
									className="size-3.5"
									fill="currentColor"
									strokeWidth={0}
								/>
							) : (
								<Play
									aria-hidden
									className="size-3.5 translate-x-px"
									fill="currentColor"
									strokeWidth={0}
								/>
							)}
						</button>
					</div>
				</div>

				<div
					role="tabpanel"
					id={panelId}
					aria-labelledby={`${uid}-tab-${index}`}
					tabIndex={0}
					className="focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-gray-950 focus-visible:outline-solid"
				>
					{/* Every answer is laid out invisibly in the same cell, so the frame is as tall as the tallest one and nothing jumps. */}
					<div className="grid grid-cols-1 px-5 pt-5 pb-6 sm:px-6 sm:pt-6 sm:pb-7">
						{ghosts}
						<AnswerBody
							key={`live-${run}`}
							ex={ex}
							layout={layouts[index] as Layout}
							frame={frame}
							business={business}
							animate={run > 0}
							className={cx(
								"transition-opacity duration-200",
								frame.leaving && "opacity-0",
							)}
						/>
					</div>

					<div
						aria-hidden
						className="flex h-[4.75rem] items-center border-stone-200 border-t bg-stone-50 px-5 sm:px-6"
					>
						{frame.verdict ? (
							<div
								key={`verdict-${run}`}
								className={cx(
									"flex items-center gap-3.5 transition-opacity duration-200",
									frame.leaving && "opacity-0",
								)}
							>
								<AnswerTile
									status={ex.status}
									rank={ex.rank}
									className={run > 0 ? "landing-pop" : undefined}
								/>
								<div className={run > 0 ? "landing-rise" : undefined}>
									<p className="font-semibold text-[0.9375rem] text-gray-950 leading-5">
										{title}
									</p>
									<p className="mt-0.5 text-[0.8125rem] text-gray-500 leading-5">
										PICKED&rsquo;s verdict for {business}
									</p>
								</div>
							</div>
						) : (
							<div className="flex items-center gap-3.5">
								<AnswerTile status="none" />
								<p className="text-[0.8125rem] text-gray-500">
									Checking the answer for {business}&hellip;
								</p>
							</div>
						)}
					</div>

					<div className="sr-only">
						<p>
							A customer asked {ex.engineLabel}: {ex.question}
						</p>
						<p>
							{ex.engineLabel} answered: {ex.excerpt}
						</p>
						<p>Places named, in order:</p>
						<ol>
							{ex.names.map((n, k) => (
								<li key={`${k}-${n}`}>{n}</li>
							))}
						</ol>
					</div>
					{/* Announced only when the visitor picked this answer; autoplay stays quiet. */}
					<p className="sr-only" aria-live={auto ? "off" : "polite"}>
						{frame.verdict ? `${title}. PICKED's verdict for ${business}.` : ""}
					</p>
				</div>
			</div>
			<figcaption className="mt-4 min-h-10 text-gray-500 text-sm leading-5">
				Real answers from the {business} run, {checkedOn}.{" "}
				{ex.collector === "browser"
					? "This one was collected in a signed-in browser."
					: "Asked through Olostep."}
			</figcaption>
		</figure>
	);
}

function AnswerBody({
	ex,
	layout,
	frame,
	business,
	animate,
	className,
}: {
	ex: ReplayItem;
	layout: Layout;
	frame: Frame;
	business: string;
	animate: boolean;
	className?: string;
}) {
	const rise = animate ? "landing-rise" : undefined;
	const rows = layout.rows.slice(0, frame.rows);
	const perColumn = Math.ceil(layout.rows.length / 2);
	return (
		<div
			aria-hidden
			className={cx("col-start-1 row-start-1 flex min-w-0 flex-col", className)}
		>
			<div className="flex justify-end pl-8 sm:pl-16">
				<p className="relative rounded-2xl rounded-br-md bg-stone-100 px-4 py-2.5 text-[0.9375rem] text-gray-950 leading-6">
					{/* The full question sizes the bubble; the typed text sits on top, so the bubble never reflows. */}
					<span className="invisible">{ex.question}</span>
					<span className="absolute inset-0 px-4 py-2.5">
						{ex.question.slice(0, frame.chars)}
						{frame.caret ? (
							<span className="relative inline-block h-[1.15em] w-0 align-[-0.2em]">
								<span className="landing-caret absolute inset-y-0 left-px w-0.5 rounded-full bg-gray-950" />
							</span>
						) : null}
					</span>
				</p>
			</div>

			{frame.answer ? (
				<div className={cx("mt-5", rise)}>
					<p className="flex h-5 items-center gap-2 text-[0.8125rem]">
						<span className="font-semibold text-gray-950">
							{ex.engineLabel}
						</span>
						{frame.reading ? (
							<span className="inline-flex items-center gap-1.5 text-gray-500">
								<LoaderCircle
									aria-hidden
									className="size-3.5 motion-safe:animate-spin"
									strokeWidth={2}
								/>
								Reading sources
							</span>
						) : null}
					</p>
					{frame.excerpt ? (
						<p
							className={cx(
								"mt-1.5 text-pretty text-[0.9375rem] text-gray-700 leading-relaxed",
								rise,
							)}
						>
							{ex.excerpt}
						</p>
					) : null}
				</div>
			) : null}

			{frame.list ? (
				<div className="mt-5">
					<p className={cx("text-[0.8125rem] text-gray-500", rise)}>
						Places {ex.engineLabel} named, in order
					</p>
					<ol
						className="mt-2 grid grid-flow-col grid-cols-2 grid-rows-[repeat(var(--rows),auto)] gap-x-1 gap-y-0.5 sm:gap-x-2 sm:gap-y-1"
						style={{ "--rows": perColumn } as CSSProperties}
					>
						{rows.map((r) => (
							<Row
								key={r.rank}
								rank={r.rank}
								name={r.name}
								mark={r.name === business ? ex.status : null}
								className={rise}
							/>
						))}
					</ol>
					{frame.extra && layout.more > 0 ? (
						<p
							className={cx(
								"mt-1 flex h-8 items-center pl-8 text-[0.8125rem] text-gray-500 sm:pl-[2.375rem]",
								rise,
							)}
						>
							+{layout.more} more
						</p>
					) : null}
					{frame.extra && ex.status === "missing" ? (
						<div
							className={cx(
								"mt-2 flex h-10 items-center gap-2.5 rounded-lg bg-rose-50 px-2.5 font-medium text-[0.9375rem] text-rose-800 ring-1 ring-rose-600/20 ring-inset",
								rise,
							)}
						>
							<span className="flex w-4 shrink-0 justify-end">
								<span className="h-0.5 w-3 rounded-full bg-rose-500" />
							</span>
							{business} is not in this answer
						</div>
					) : null}
				</div>
			) : null}
		</div>
	);
}

function Row({
	rank,
	name,
	mark,
	className,
}: {
	rank: number;
	name: string;
	mark: ReplayItem["status"] | null;
	className?: string;
}) {
	const tone =
		mark === "recommended"
			? {
					row: "bg-emerald-50 ring-1 ring-emerald-600/25 ring-inset",
					ink: "text-emerald-700",
					note: "Recommended",
				}
			: mark === "mentioned"
				? {
						row: "bg-amber-50 ring-1 ring-amber-600/30 ring-inset",
						ink: "text-amber-800",
						note: "Not recommended",
					}
				: null;
	return (
		<li
			className={cx(
				"flex h-8 min-w-0 items-center gap-2 rounded-lg px-2 text-sm sm:h-9 sm:gap-2.5 sm:px-2.5 sm:text-[0.9375rem]",
				tone?.row,
				className,
			)}
		>
			<span
				className={cx(
					"w-4 shrink-0 text-right text-[0.8125rem] tabular-nums",
					tone ? tone.ink : "text-gray-500",
				)}
			>
				{rank}
			</span>
			<span
				className={cx(
					"truncate",
					tone ? "font-semibold text-gray-950" : "text-gray-800",
				)}
			>
				{name}
			</span>
			{tone ? (
				<span
					className={cx(
						"ml-auto hidden shrink-0 pl-2 font-medium text-xs sm:inline",
						tone.ink,
					)}
				>
					{tone.note}
				</span>
			) : null}
		</li>
	);
}
