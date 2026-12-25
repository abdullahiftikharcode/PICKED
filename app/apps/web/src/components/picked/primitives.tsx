/**
 * Shared building blocks for the PICKED dashboard pages.
 * One look everywhere: calm neutral surfaces, one accent per meaning
 * (emerald = picked/good, amber = watch, rose = lost), big tabular numbers,
 * sentence-case labels. Use these instead of hand-rolled cards and pills.
 */
import { EngineGlyph } from "@/components/picked/landing/engine-glyph";
import type { PickedAIResult } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

export type Tone = "good" | "warn" | "bad" | "neutral";

const TONE_TEXT: Record<Tone, string> = {
	good: "text-emerald-700 dark:text-emerald-400",
	warn: "text-amber-700 dark:text-amber-400",
	bad: "text-rose-700 dark:text-rose-400",
	neutral: "text-gray-900 dark:text-gray-100",
};

const TONE_PILL: Record<Tone, string> = {
	good: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
	warn: "bg-amber-50 text-amber-800 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
	bad: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
	neutral:
		"bg-gray-50 text-gray-700 ring-gray-900/10 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10",
};

const TONE_DOT: Record<Tone, string> = {
	good: "bg-emerald-500",
	warn: "bg-amber-500",
	bad: "bg-rose-500",
	neutral: "bg-gray-400",
};

/** Page container: same width and rhythm on every page. White canvas; panels carry the structure. */
export function Page({ children }: { children: ReactNode }) {
	return (
		<div className="min-h-full bg-white dark:bg-neutral-950">
			<div className="mx-auto w-full max-w-[1120px] space-y-8 px-5 pt-8 pb-20 sm:space-y-10 sm:px-8 sm:pt-10 lg:px-12">
				{children}
			</div>
		</div>
	);
}

/** Top of a page: what this page answers, in one sentence. Same type as the landing page's section titles. */
export function PageIntro({
	eyebrow,
	title,
	summary,
	actions,
}: {
	eyebrow?: ReactNode;
	title: ReactNode;
	summary?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
			<div className="min-w-0 space-y-3">
				{eyebrow ? (
					<p className="text-sm text-gray-500 dark:text-gray-400">{eyebrow}</p>
				) : null}
				<h1 className="font-display text-[2rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance text-gray-950 sm:text-[2.5rem] dark:text-gray-50">
					{title}
				</h1>
				{summary ? (
					<p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-pretty text-gray-600 sm:text-base dark:text-gray-400">
						{summary}
					</p>
				) : null}
			</div>
			{actions ? (
				<div className="flex shrink-0 flex-wrap items-center gap-2">
					{actions}
				</div>
			) : null}
		</header>
	);
}

/** Ink surface for engine moments (Olostep evidence, live ask, account and demo notices). The one dark block on a page. */
export function EnginePanel({
	eyebrow,
	title,
	description,
	action,
	children,
	className,
}: {
	eyebrow?: ReactNode;
	title?: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	children?: ReactNode;
	className?: string;
}) {
	return (
		<section
			className={cn(
				"relative overflow-hidden rounded-2xl bg-gray-950 p-6 text-white ring-1 ring-gray-950 sm:p-8 dark:bg-neutral-900 dark:ring-white/10",
				className,
			)}
		>
			<div className="relative space-y-4">
				{eyebrow || title || action ? (
					<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
						<div className="min-w-0 space-y-1.5">
							{eyebrow ? (
								<p className="inline-flex items-center gap-2 text-xs font-medium text-white/60">
									<EngineGlyph tone="white" />
									<span>{eyebrow}</span>
								</p>
							) : null}
							{title ? (
								<h2 className="font-display text-lg font-semibold tracking-tight text-white sm:text-xl">
									{title}
								</h2>
							) : null}
							{description ? (
								<p className="max-w-[74ch] text-sm leading-relaxed text-white/70">
									{description}
								</p>
							) : null}
						</div>
						{action ? <div className="shrink-0">{action}</div> : null}
					</div>
				) : null}
				{children}
			</div>
		</section>
	);
}

/** Panel surface: white, hairline ring, one faint shadow. Every boxed area on every page uses this look. */
export const PANEL =
	"rounded-2xl bg-white ring-1 ring-stone-200 shadow-[0_1px_2px_rgb(12_10_9/0.04)] dark:bg-neutral-900 dark:ring-white/10 dark:shadow-none";

/** A white surface with an optional heading row. */
export function Section({
	title,
	description,
	action,
	children,
	className,
	padded = true,
	id,
}: {
	title?: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	padded?: boolean;
	id?: string;
}) {
	return (
		<section
			id={id}
			className={cn(PANEL, "scroll-mt-20", padded && "p-6 sm:p-8", className)}
		>
			{title || action ? (
				<div
					className={cn(
						"flex items-start justify-between gap-4",
						padded ? "mb-6" : "px-6 pt-6 pb-4 sm:px-8 sm:pt-7",
					)}
				>
					<div className="min-w-0 space-y-1">
						{title ? (
							<h2 className="font-display text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50">
								{title}
							</h2>
						) : null}
						{description ? (
							<p className="max-w-[78ch] text-sm leading-relaxed text-gray-500 lg:text-[15px] dark:text-gray-400">
								{description}
							</p>
						) : null}
					</div>
					{action ? <div className="shrink-0">{action}</div> : null}
				</div>
			) : null}
			{children}
		</section>
	);
}

/** One number with its label: the dashboard's main unit of meaning. */
export function Stat({
	label,
	value,
	hint,
	tone = "neutral",
}: {
	label: ReactNode;
	value: ReactNode;
	hint?: ReactNode;
	tone?: Tone;
}) {
	return (
		<div className="min-w-0 space-y-2">
			<p className="text-[0.8125rem] text-gray-500 dark:text-gray-400">
				{label}
			</p>
			<p
				className={cn(
					"font-display text-[2rem] leading-none font-semibold tracking-[-0.03em] tabular-nums",
					TONE_TEXT[tone],
				)}
			>
				{value}
			</p>
			{hint ? (
				<p className="text-[0.8125rem] leading-relaxed text-gray-500 dark:text-gray-400">
					{hint}
				</p>
			) : null}
		</div>
	);
}

/** A row of figures separated by hairlines (columns on desktop, rows on mobile), as on the landing page. */
export function StatRow({
	children,
	className,
}: { children: ReactNode; className?: string }) {
	return (
		<div
			className={cn(
				"grid divide-y divide-stone-200 sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0 dark:divide-white/10",
				"[&>*]:py-5 sm:[&>*]:px-6 sm:[&>*]:py-0 sm:[&>*:first-child]:pl-0 sm:[&>*:last-child]:pr-0",
				className,
			)}
		>
			{children}
		</div>
	);
}

export type ButtonVariant = "primary" | "secondary" | "ghost";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
	primary:
		"bg-gray-950 text-white hover:bg-gray-800 disabled:hover:bg-gray-950 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200",
	secondary:
		"bg-white text-gray-950 ring-1 ring-inset ring-stone-300 hover:bg-stone-50 hover:ring-stone-400 dark:bg-white/5 dark:text-gray-100 dark:ring-white/15 dark:hover:bg-white/10",
	ghost:
		"text-gray-700 hover:bg-stone-100 hover:text-gray-950 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white",
};

/** Pill buttons, same as the landing page. Use for <button>, <a> and <Link> alike. */
export function buttonClass(
	variant: ButtonVariant = "primary",
	size: "sm" | "md" = "md",
	className?: string,
): string {
	return cn(
		"inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors duration-150",
		"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white",
		"disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
		size === "md" ? "h-10 px-4.5 text-sm" : "h-8 px-3.5 text-[0.8125rem]",
		BUTTON_VARIANT[variant],
		className,
	);
}

/** Short status label with a colored dot. */
export function Verdict({
	tone,
	children,
	className,
}: { tone: Tone; children: ReactNode; className?: string }) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset lg:px-3 lg:text-[13px]",
				TONE_PILL[tone],
				className,
			)}
		>
			<span
				className={cn("size-1.5 rounded-full", TONE_DOT[tone])}
				aria-hidden
			/>
			{children}
		</span>
	);
}

/** Neutral tag, e.g. a competitor name. */
export function Chip({
	children,
	className,
}: { children: ReactNode; className?: string }) {
	return (
		<span
			className={cn(
				"inline-flex items-center rounded-md bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 lg:text-[13px] dark:bg-white/10 dark:text-gray-300",
				className,
			)}
		>
			{children}
		</span>
	);
}

/** Shows the first `max` items and a "+N" count so rows stay one line. */
export function ChipList({
	items,
	max = 3,
}: { items: string[]; max?: number }) {
	if (items.length === 0)
		return <span className="text-xs text-gray-500">None</span>;
	const shown = items.slice(0, max);
	const rest = items.length - shown.length;
	return (
		<div className="flex flex-wrap items-center gap-1.5">
			{shown.map((item) => (
				<Chip key={item}>{item}</Chip>
			))}
			{rest > 0 ? (
				<span
					className="text-xs text-gray-500"
					title={items.slice(max).join(", ")}
				>
					+{rest}
				</span>
			) : null}
		</div>
	);
}

export function domainOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

/** A source link that shows its domain, opening in a new tab. */
export function SourceLink({
	url,
	label,
	className,
}: { url: string; label?: ReactNode; className?: string }) {
	return (
		<a
			href={url}
			target="_blank"
			rel="noreferrer"
			className={cn(
				"group inline-flex max-w-full items-center gap-1 rounded-sm text-sm font-medium text-gray-700 underline decoration-gray-300 underline-offset-4 hover:text-gray-950 hover:decoration-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:text-gray-300 dark:decoration-gray-600 dark:hover:text-white",
				className,
			)}
		>
			<span className="truncate">{label ?? domainOf(url)}</span>
			<ArrowUpRight
				className="size-3.5 shrink-0 text-gray-400 group-hover:text-gray-700"
				aria-hidden
			/>
		</a>
	);
}

/** Small "via Olostep" provenance line; keep it quiet but present. */
export function Provenance({ children }: { children: ReactNode }) {
	return <p className="text-xs text-gray-500 dark:text-gray-400">{children}</p>;
}

/* ------------------------------------------------------------------ */
/* Answer strip: the dashboard's signature. One tile per AI answer,     */
/* one row per assistant, one column per customer question.            */
/* ------------------------------------------------------------------ */

const ENGINE_LABEL: Record<PickedAIResult["engine"], string> = {
	chatgpt: "ChatGPT",
	gemini: "Gemini",
	perplexity: "Perplexity",
};
const ENGINE_ORDER: PickedAIResult["engine"][] = [
	"chatgpt",
	"gemini",
	"perplexity",
];

export type AnswerOutcome = "picked" | "mentioned" | "missed" | "none";

export function answerOutcome(r: PickedAIResult | undefined): AnswerOutcome {
	if (!r) return "none";
	if (r.recommended) return "picked";
	if (r.businessMentioned) return "mentioned";
	return "missed";
}

const OUTCOME_TILE: Record<AnswerOutcome, string> = {
	picked: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950",
	mentioned:
		"bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-600/30 dark:bg-amber-500/15 dark:text-amber-300",
	missed:
		"bg-rose-100/80 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300",
	none: "border border-dashed border-gray-300 bg-transparent text-gray-300 dark:border-white/20",
};

const OUTCOME_LABEL: Record<AnswerOutcome, string> = {
	picked: "Recommended",
	mentioned: "Mentioned, not recommended",
	missed: "Not mentioned",
	none: "No answer collected",
};

/**
 * Every AI answer as a tile: green = AI recommended the business (with its rank),
 * amber = mentioned but not recommended, rose = not mentioned, dashed = no answer collected.
 * Same meanings as the Verdict tones used in the AI discovery matrix.
 * Columns are the customer questions in order, so a column reads "this question, every AI".
 */
/** A shape per outcome, so the strip reads without colour: rank, dot, dash, empty. */
function TileGlyph({
	outcome,
	position,
}: { outcome: ReturnType<typeof answerOutcome>; position?: number | null }) {
	if (outcome === "picked") return position ? <>{position}</> : null;
	if (outcome === "mentioned")
		return <span className="size-1.5 rounded-full bg-current" />;
	if (outcome === "missed")
		return <span className="h-0.5 w-2.5 rounded-full bg-current" />;
	return null;
}

export function AnswerStrip({
	results,
	questionIds,
	questionText,
	size = "md",
	animate = false,
	showLegend = true,
	hrefFor,
	className,
}: {
	results: PickedAIResult[];
	/** Question ids in display order (defaults to the order found in results). */
	questionIds?: string[];
	/** id -> question text, used for tile tooltips. */
	questionText?: Record<string, string>;
	size?: "md" | "lg";
	/** Fill the tiles in once on first paint (respects reduced motion). */
	animate?: boolean;
	showLegend?: boolean;
	/** Link a tile to that answer (for example an anchor on the AI discovery page). */
	hrefFor?: (
		engine: PickedAIResult["engine"],
		queryId: string,
	) => string | undefined;
	className?: string;
}) {
	const ids = questionIds?.length
		? questionIds
		: [...new Set(results.map((r) => r.queryId))];
	const engines = ENGINE_ORDER.filter((e) =>
		results.some((r) => r.engine === e),
	);
	const byKey = new Map(results.map((r) => [`${r.engine}:${r.queryId}`, r]));
	const tile =
		size === "lg"
			? "size-11 text-base rounded-lg lg:size-12 lg:rounded-xl"
			: "size-8 text-xs rounded-md lg:size-9 lg:text-sm";
	let n = 0;

	return (
		<div className={cn("space-y-4", className)}>
			<div className="overflow-x-auto">
				<table className="border-separate border-spacing-1.5">
					<thead>
						<tr>
							<th className="sr-only">Assistant</th>
							{ids.map((id, i) => (
								<th
									key={id}
									scope="col"
									className="pb-1 text-center text-xs font-medium text-gray-500 tabular-nums"
									title={questionText?.[id]}
								>
									<span className="sr-only">Question </span>
									{i + 1}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{engines.map((engine) => (
							<tr key={engine}>
								<th
									scope="row"
									className="pr-4 text-left text-sm font-medium whitespace-nowrap text-gray-600 lg:text-[15px] dark:text-gray-300"
								>
									{ENGINE_LABEL[engine]}
								</th>
								{ids.map((id) => {
									const r = byKey.get(`${engine}:${id}`);
									const outcome = answerOutcome(r);
									const delay = n++ * 35;
									const style: CSSProperties | undefined = animate
										? {
												animation: `picked-tile-in 320ms cubic-bezier(0.2, 0.7, 0.2, 1) ${delay}ms both`,
											}
										: undefined;
									const label = `${ENGINE_LABEL[engine]}, question ${ids.indexOf(id) + 1}: ${OUTCOME_LABEL[outcome]}${
										outcome === "picked" && r?.position
											? ` (#${r.position})`
											: ""
									}`;
									const href = r ? hrefFor?.(engine, id) : undefined;
									const face = (
										<span
											role="img"
											aria-label={label}
											title={
												questionText?.[id]
													? `${label}\n${questionText[id]}`
													: label
											}
											style={style}
											className={cn(
												"flex items-center justify-center font-semibold tabular-nums motion-reduce:!animate-none",
												tile,
												OUTCOME_TILE[outcome],
											)}
										>
											<TileGlyph outcome={outcome} position={r?.position} />
										</span>
									);
									return (
										<td key={id} className="p-0">
											{href ? (
												<a
													href={href}
													className="block rounded-md transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 motion-reduce:transition-none"
												>
													{face}
												</a>
											) : (
												face
											)}
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{(() => {
				// Say plainly when an assistant answered fewer questions, so dashed tiles read as "not collected", not broken.
				const gaps = engines
					.map((e) => ({
						e,
						n: ids.filter((id) => byKey.has(`${e}:${id}`)).length,
					}))
					.filter(({ n }) => n < ids.length);
				return gaps.length ? (
					<p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
						{gaps
							.map(
								({ e, n }) =>
									`${ENGINE_LABEL[e]} answered ${n} of ${ids.length}`,
							)
							.join("; ")}
						. Olostep could not collect the other answers and did not charge for
						them, so they are shown as no answer instead of a guess.
					</p>
				) : null;
			})()}
			{showLegend ? (
				<ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500 dark:text-gray-400">
					{(["picked", "mentioned", "missed", "none"] as const).map((o) => (
						<li key={o} className="flex items-center gap-2">
							<span
								className={cn(
									"flex size-4 items-center justify-center rounded-[4px] text-[10px] font-semibold",
									OUTCOME_TILE[o],
								)}
								aria-hidden
							>
								<TileGlyph outcome={o} position={o === "picked" ? 1 : null} />
							</span>
							{o === "picked"
								? "Recommended (number = rank)"
								: OUTCOME_LABEL[o]}
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}
