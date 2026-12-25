import Link from "next/link";
import type { ReactNode } from "react";
import type { TileStatus } from "./data";

/**
 * Landing-page building blocks. Every section uses these so spacing, type and colour stay in one system.
 *
 * Tokens (Tailwind classes, light only):
 *   paper  bg-white            surface   bg-white ring-1 ring-stone-200
 *   tint   bg-stone-50         line      border-stone-200
 *   ink    text-gray-950 / bg-gray-950 (dark band)
 *   muted  text-gray-600 (on white), text-gray-400 (on ink)
 *   meaning only: emerald = recommended, amber = named but not recommended, rose = left out
 * Type: font-display (Bricolage Grotesque) for headings and big numbers, Geist for everything else.
 */

export function cx(...parts: Array<string | false | null | undefined>): string {
	return parts.filter(Boolean).join(" ");
}

export const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950";
export const FOCUS_ON_INK =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-white";

export function Container({
	className,
	children,
}: { className?: string; children: ReactNode }) {
	return (
		<div
			className={cx("mx-auto w-full max-w-[1160px] px-5 sm:px-8", className)}
		>
			{children}
		</div>
	);
}

export function Section({
	id,
	tone = "paper",
	className,
	labelledBy,
	children,
}: {
	id?: string;
	tone?: "paper" | "tint" | "ink";
	className?: string;
	labelledBy?: string;
	children: ReactNode;
}) {
	return (
		<section
			id={id}
			aria-labelledby={labelledBy}
			className={cx(
				"scroll-mt-16 py-20 sm:py-28",
				tone === "paper" && "bg-white text-gray-950",
				tone === "tint" && "bg-stone-50 text-gray-950",
				tone === "ink" && "bg-gray-950 text-white",
				className,
			)}
		>
			{children}
		</section>
	);
}

/** Section title + one short lede. Left aligned; no label above the title. */
export function SectionHead({
	id,
	title,
	lede,
	tone = "paper",
	className,
}: {
	id?: string;
	title: ReactNode;
	lede?: ReactNode;
	tone?: "paper" | "tint" | "ink";
	className?: string;
}) {
	return (
		<div className={cx("max-w-[40rem]", className)}>
			<h2
				id={id}
				className="text-balance font-display font-semibold text-[2.25rem] leading-[1.04] tracking-[-0.035em] sm:text-[3.25rem]"
			>
				{title}
			</h2>
			{lede ? (
				<p
					className={cx(
						"mt-5 text-pretty text-[1.0625rem] leading-relaxed sm:text-lg",
						tone === "ink" ? "text-gray-400" : "text-gray-600",
					)}
				>
					{lede}
				</p>
			) : null}
		</div>
	);
}

type ButtonVariant = "primary" | "secondary" | "inverse" | "outline-inverse";

const BUTTON: Record<ButtonVariant, string> = {
	primary: `bg-gray-950 text-white hover:bg-gray-800 ${FOCUS}`,
	secondary: `bg-white text-gray-950 ring-1 ring-inset ring-stone-300 hover:bg-stone-50 hover:ring-stone-400 ${FOCUS}`,
	inverse: `bg-white text-gray-950 hover:bg-stone-200 ${FOCUS_ON_INK}`,
	"outline-inverse": `text-white ring-1 ring-inset ring-white/25 hover:bg-white/10 hover:ring-white/40 ${FOCUS_ON_INK}`,
};

export function ButtonLink({
	href,
	variant = "primary",
	size = "md",
	className,
	children,
}: {
	href: string;
	variant?: ButtonVariant;
	size?: "sm" | "md";
	className?: string;
	children: ReactNode;
}) {
	const external = /^https?:/.test(href);
	const cls = cx(
		"inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors duration-150",
		size === "md" ? "h-11 px-5 text-[0.9375rem]" : "h-9 px-4 text-sm",
		BUTTON[variant],
		className,
	);
	if (external) {
		return (
			<a href={href} className={cls} target="_blank" rel="noreferrer">
				{children}
			</a>
		);
	}
	if (href.startsWith("#")) {
		return (
			<a href={href} className={cls}>
				{children}
			</a>
		);
	}
	return (
		<Link href={href} className={cls}>
			{children}
		</Link>
	);
}

const TILE: Record<TileStatus, string> = {
	recommended: "bg-emerald-600 text-white",
	mentioned: "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-600/30",
	missing: "bg-rose-100/80 text-rose-700 ring-1 ring-inset ring-rose-600/20",
	none: "bg-transparent text-gray-400 border border-dashed border-stone-300",
};

export const STATUS_LABEL: Record<TileStatus, string> = {
	recommended: "Recommended",
	mentioned: "Named, not recommended",
	missing: "Left out",
	none: "No answer collected",
};

/**
 * One AI answer, as on the dashboard: a green tile with SMASH's rank when recommended,
 * an amber dot when named but not recommended, a rose dash when left out.
 */
export function AnswerTile({
	status,
	rank,
	size = "md",
	label,
	className,
}: {
	status: TileStatus;
	rank?: number | null;
	size?: "xs" | "sm" | "md" | "lg";
	label?: string;
	className?: string;
}) {
	const dim = {
		xs: "size-4 rounded-[4px] text-[10px]",
		sm: "size-7 rounded-md text-xs",
		md: "size-11 rounded-[10px] text-[0.9375rem]",
		lg: "size-14 rounded-xl text-lg",
	}[size];
	return (
		<span
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			className={cx(
				"inline-flex shrink-0 items-center justify-center font-semibold tabular-nums",
				dim,
				TILE[status],
				className,
			)}
		>
			{status === "recommended" ? (
				(rank ?? "")
			) : status === "mentioned" ? (
				<span
					className={cx(
						"rounded-full bg-amber-700",
						size === "xs" ? "size-1" : "size-1.5",
					)}
				/>
			) : status === "missing" ? (
				<span
					className={cx(
						"h-0.5 rounded-full bg-rose-500",
						size === "xs" ? "w-2" : "w-3",
					)}
				/>
			) : null}
		</span>
	);
}

/** The legend under any tile grid. */
export function TileLegend({ className }: { className?: string }) {
	const items: Array<{ status: TileStatus; text: string }> = [
		{ status: "recommended", text: "Recommended (number = rank)" },
		{ status: "mentioned", text: STATUS_LABEL.mentioned },
		{ status: "missing", text: STATUS_LABEL.missing },
	];
	return (
		<ul
			className={cx(
				"flex flex-wrap gap-x-5 gap-y-2 text-gray-600 text-sm",
				className,
			)}
		>
			{items.map((i) => (
				<li key={i.status} className="flex items-center gap-2">
					<AnswerTile
						status={i.status}
						rank={i.status === "recommended" ? 1 : null}
						size="xs"
					/>
					{i.text}
				</li>
			))}
		</ul>
	);
}
