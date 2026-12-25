"use client";

import { cn } from "@picked/utils";

/** One finished run, as GET /api/picked/schedule returns it. */
export type RunPoint = {
	at: string;
	recommendedCount: number;
	totalQueries: number;
	topRival?: { name: string; recommendedCount: number } | null;
	trigger?: string;
};

export type WeeklySchedule = {
	enabled: boolean;
	everyDays: number;
	language: "en" | "ur";
	lastRunAt: string | null;
	nextRunAt: string | null;
};

export type ScheduleStatus = { schedule: WeeklySchedule; history: RunPoint[] };

const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/** "13 Dec" */
export function formatDay(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "2:17 am" */
export function formatTime(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	const h = date.getHours();
	const m = String(date.getMinutes()).padStart(2, "0");
	return `${h % 12 || 12}:${m} ${h >= 12 ? "pm" : "am"}`;
}

/** "19 Dec, 2:17 am", built by hand so server and browser render the same text. */
export function formatDayTime(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return `${formatDay(iso)}, ${formatTime(iso)}`;
}

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-gray-100";

/** Finished runs with a result, oldest first. */
function validRuns(history: RunPoint[]): RunPoint[] {
	return [...history]
		.filter((run) => run.totalQueries > 0 && !Number.isNaN(Date.parse(run.at)))
		.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * On/off switch. A real button with role="switch", so Space and Enter toggle it.
 * Name it with `label` (visible), `labelledBy` or `ariaLabel`.
 */
export function Switch({
	checked,
	disabled,
	busy,
	onToggle,
	label,
	labelledBy,
	ariaLabel,
	describedBy,
}: {
	checked: boolean;
	disabled?: boolean;
	/** Saving: clicks are ignored by the caller, but the button keeps focus. */
	busy?: boolean;
	onToggle: () => void;
	label?: string;
	labelledBy?: string;
	ariaLabel?: string;
	describedBy?: string;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-busy={busy || undefined}
			aria-labelledby={labelledBy}
			aria-label={ariaLabel}
			aria-describedby={describedBy}
			disabled={disabled}
			onClick={onToggle}
			className={cn(
				"group inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-full text-sm font-medium text-gray-950 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-100",
				FOCUS,
			)}
		>
			<span
				aria-hidden
				className={cn(
					"relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-150 motion-reduce:transition-none",
					checked
						? "bg-gray-950 dark:bg-gray-100"
						: "bg-stone-200 group-hover:bg-stone-300 dark:bg-white/15 dark:group-hover:bg-white/25",
					busy && "opacity-70",
				)}
			>
				<span
					className={cn(
						"absolute left-0.5 size-5 rounded-full bg-white shadow-[0_1px_2px_rgb(12_10_9/0.2)] transition-transform duration-150 motion-reduce:transition-none dark:bg-neutral-900",
						checked && "translate-x-4",
					)}
				/>
			</span>
			{label}
		</button>
	);
}

const PAD_X = 4; // percent of the plot kept clear on each side, so markers and labels never clip

/**
 * Results over time: one point per finished run, x by date, y = answers that recommended the
 * business out of all answers. The top rival is drawn as a quieter second series. Only real runs
 * are plotted; the next scheduled check is a dashed marker with no value.
 * The same numbers are listed in <CheckHistory>, which screen readers get instead of the plot.
 */
export function ResultsOverTime({
	businessName,
	history,
	nextRunAt,
}: {
	businessName: string;
	history: RunPoint[];
	nextRunAt: string | null;
}) {
	const runs = validRuns(history);

	if (runs.length === 0) {
		return (
			<div className="flex min-h-40 items-center justify-center rounded-xl bg-stone-50 px-6 py-8 text-center text-sm text-gray-500 ring-1 ring-stone-200/70 dark:bg-white/5 dark:text-gray-400 dark:ring-white/10">
				No checks yet. Your first check adds the first point here.
			</div>
		);
	}

	const times = runs.map((run) => Date.parse(run.at));
	const nextTime = nextRunAt ? Date.parse(nextRunAt) : Number.NaN;
	const hasNext = Number.isFinite(nextTime);
	const minT = Math.min(...times);
	const maxT = Math.max(...times, hasNext ? nextTime : -Infinity);
	const span = maxT - minT;
	const xOf = (t: number) =>
		span > 0 ? PAD_X + ((t - minT) / span) * (100 - 2 * PAD_X) : PAD_X;
	const yOf = (count: number, total: number) =>
		total > 0 ? (count / total) * 100 : 0;

	const points = runs.map((run) => ({
		run,
		x: xOf(Date.parse(run.at)),
		you: yOf(run.recommendedCount, run.totalQueries),
		rival: run.topRival
			? yOf(run.topRival.recommendedCount, run.totalQueries)
			: null,
	}));
	const last = points[points.length - 1];
	const rivalName =
		[...runs].reverse().find((run) => run.topRival)?.topRival?.name ?? null;
	const labelsLeft = last ? last.x > 70 : false;
	const line = (key: "you" | "rival") =>
		points
			.filter((p) => p[key] != null)
			.map((p) => `${p.x},${100 - (p[key] ?? 0)}`)
			.join(" ");

	return (
		<figure className="min-w-0 space-y-4">
			<figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
				<span className="text-sm font-medium text-gray-950 dark:text-gray-50">
					Share of AI answers that picked you
				</span>
				<span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
					<span className="inline-flex items-center gap-1.5">
						<span
							aria-hidden
							className="h-0.5 w-3.5 rounded-full bg-gray-950 dark:bg-gray-100"
						/>
						{businessName}
					</span>
					{rivalName ? (
						<span className="inline-flex items-center gap-1.5">
							<span
								aria-hidden
								className="h-0.5 w-3.5 rounded-full bg-stone-300 dark:bg-stone-600"
							/>
							{rivalName}
						</span>
					) : null}
				</span>
			</figcaption>

			<div className="flex gap-2" aria-hidden>
				{/* y axis: share of AI answers that recommended the business */}
				<div className="relative h-36 w-9 shrink-0 text-right text-[11px] text-gray-500 tabular-nums sm:h-40 dark:text-gray-400">
					<span className="absolute top-0 right-0 -translate-y-1/2">100%</span>
					<span className="absolute top-1/2 right-0 -translate-y-1/2">50%</span>
					<span className="absolute right-0 bottom-0 translate-y-1/2">0%</span>
				</div>

				<div className="min-w-0 flex-1">
					<div className="relative h-36 sm:h-40">
						{/* Hairline grid; the baseline is a shade darker */}
						{[0, 50, 100].map((g) => (
							<span
								key={g}
								className={cn(
									"absolute inset-x-0 h-px",
									g === 0
										? "bg-stone-200 dark:bg-white/15"
										: "bg-stone-100 dark:bg-white/5",
								)}
								style={{ bottom: `${g}%` }}
							/>
						))}

						{/* Next scheduled check: a date, not a value */}
						{hasNext ? (
							<span
								className="absolute inset-y-0 w-0 border-l border-dashed border-stone-300 dark:border-white/25"
								style={{ left: `${xOf(nextTime)}%` }}
							/>
						) : null}

						<svg
							className="absolute inset-0 h-full w-full overflow-visible"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
						>
							{rivalName && points.length > 1 ? (
								<polyline
									points={line("rival")}
									fill="none"
									className="stroke-stone-300 dark:stroke-stone-600"
									strokeWidth={2}
									strokeLinejoin="round"
									strokeLinecap="round"
									vectorEffect="non-scaling-stroke"
								/>
							) : null}
							{points.length > 1 ? (
								<polyline
									points={line("you")}
									fill="none"
									className="stroke-gray-950 dark:stroke-gray-100"
									strokeWidth={2}
									strokeLinejoin="round"
									strokeLinecap="round"
									vectorEffect="non-scaling-stroke"
								/>
							) : null}
						</svg>

						{points.map((p) => (
							<div key={p.run.at}>
								{p.rival != null ? (
									<span
										className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-stone-300 ring-2 ring-white dark:bg-stone-600 dark:ring-neutral-900"
										style={{ left: `${p.x}%`, bottom: `${p.rival}%` }}
									/>
								) : null}
								<span
									className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-gray-950 ring-2 ring-white dark:bg-gray-100 dark:ring-neutral-900"
									style={{ left: `${p.x}%`, bottom: `${p.you}%` }}
								/>
								{/* Hover target for this run: wider than the marks */}
								<span
									className="group absolute inset-y-0 w-6 -translate-x-1/2"
									style={{ left: `${p.x}%` }}
								>
									<span
										className={cn(
											"pointer-events-none invisible absolute -top-2 z-10 w-max -translate-y-full rounded-lg bg-white px-3 py-2 text-left text-xs opacity-0 shadow-[0_6px_16px_-4px_rgb(12_10_9/0.12)] ring-1 ring-stone-200 transition-opacity duration-150 group-hover:visible group-hover:opacity-100 dark:bg-neutral-900 dark:ring-white/10",
											p.x > 60 ? "right-0" : "left-0",
										)}
									>
										<span className="block text-gray-500 tabular-nums dark:text-gray-400">
											{formatDayTime(p.run.at)}
										</span>
										<span className="mt-1 flex items-center gap-1.5">
											<span className="h-0.5 w-3 rounded-full bg-gray-950 dark:bg-gray-100" />
											<span className="font-medium text-gray-950 tabular-nums dark:text-gray-50">
												{p.run.recommendedCount} of {p.run.totalQueries}
											</span>
											<span className="text-gray-500 dark:text-gray-400">
												{businessName}
											</span>
										</span>
										{p.run.topRival ? (
											<span className="mt-0.5 flex items-center gap-1.5">
												<span className="h-0.5 w-3 rounded-full bg-stone-300 dark:bg-stone-600" />
												<span className="font-medium text-gray-950 tabular-nums dark:text-gray-50">
													{p.run.topRival.recommendedCount} of{" "}
													{p.run.totalQueries}
												</span>
												<span className="text-gray-500 dark:text-gray-400">
													{p.run.topRival.name}
												</span>
											</span>
										) : null}
									</span>
								</span>
							</div>
						))}

						{/* Direct value labels on the latest run */}
						{last ? (
							<>
								<span
									className={cn(
										"pointer-events-none absolute translate-y-1/2 text-xs font-medium whitespace-nowrap text-gray-950 tabular-nums dark:text-gray-50",
										labelsLeft
											? "-translate-x-[calc(100%+12px)]"
											: "translate-x-3",
									)}
									style={{ left: `${last.x}%`, bottom: `${last.you}%` }}
								>
									{last.run.recommendedCount} of {last.run.totalQueries}
								</span>
								{last.rival != null && last.run.topRival ? (
									<span
										className={cn(
											"pointer-events-none absolute translate-y-1/2 text-xs whitespace-nowrap text-gray-500 tabular-nums dark:text-gray-400",
											labelsLeft
												? "-translate-x-[calc(100%+12px)]"
												: "translate-x-3",
										)}
										style={{ left: `${last.x}%`, bottom: `${last.rival}%` }}
									>
										{last.run.topRival.recommendedCount} of{" "}
										{last.run.totalQueries}
									</span>
								) : null}
							</>
						) : null}

						{runs.length === 1 && !hasNext ? (
							<p className="pointer-events-none absolute right-0 bottom-3 hidden text-right text-xs text-gray-500 sm:block dark:text-gray-400">
								Each new check adds a point here.
							</p>
						) : null}
					</div>

					{/* x axis: run dates, and the next check when one is scheduled */}
					<div className="relative mt-2 h-4 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
						{points.map((p, idx) => (
							<span
								key={p.run.at}
								className={cn(
									"absolute whitespace-nowrap",
									p.x > 85
										? "-translate-x-full"
										: p.x < 15
											? "-translate-x-1/4"
											: "-translate-x-1/2",
									// Skip crowded middle labels; first and last always show.
									idx !== 0 &&
										idx !== points.length - 1 &&
										points.length > 6 &&
										"hidden sm:inline",
								)}
								style={{ left: `${p.x}%` }}
							>
								{formatDay(p.run.at)}
							</span>
						))}
						{hasNext ? (
							<span
								className="absolute -translate-x-full whitespace-nowrap"
								style={{ left: `${xOf(nextTime)}%` }}
							>
								Next check, {formatDay(nextRunAt ?? "")}
							</span>
						) : null}
					</div>
				</div>
			</div>

			{runs.length === 1 && !hasNext ? (
				<p className="text-xs text-gray-500 sm:hidden dark:text-gray-400">
					Each new check adds a point here.
				</p>
			) : null}
		</figure>
	);
}

/** Every finished check as a table, newest first: the readable version of the chart. */
export function CheckHistory({
	businessName,
	history,
}: { businessName: string; history: RunPoint[] }) {
	const runs = validRuns(history).reverse();
	if (runs.length === 0) return null;
	const rivalName = runs.find((run) => run.topRival)?.topRival?.name ?? null;

	return (
		<div className="min-w-0">
			<h3 className="text-sm font-medium text-gray-950 dark:text-gray-50">
				Check history
			</h3>
			<div className="mt-2 max-h-[17.5rem] overflow-y-auto">
				<table className="w-full text-sm">
					<caption className="sr-only">
						AI answers that recommended {businessName}
						{rivalName ? ` and ${rivalName}` : ""}, per check, newest first
					</caption>
					<thead>
						<tr className="border-b border-stone-200 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400">
							<th scope="col" className="py-2 pr-3 text-left font-medium">
								Check
							</th>
							<th scope="col" className="px-3 py-2 text-right font-medium">
								{businessName}
							</th>
							{rivalName ? (
								<th scope="col" className="py-2 pl-3 text-right font-medium">
									{rivalName}
								</th>
							) : null}
						</tr>
					</thead>
					<tbody className="divide-y divide-stone-200 dark:divide-white/10">
						{runs.map((run) => (
							<tr key={run.at}>
								<th
									scope="row"
									className="py-2.5 pr-3 text-left align-middle font-normal"
								>
									<span className="block text-gray-950 tabular-nums dark:text-gray-50">
										{formatDayTime(run.at)}
									</span>
									{run.trigger === "schedule" || run.trigger === "manual" ? (
										<span className="block text-xs text-gray-500 dark:text-gray-400">
											{run.trigger === "schedule"
												? "Weekly check"
												: "Run by hand"}
										</span>
									) : null}
								</th>
								<td className="px-3 py-2.5 text-right align-middle font-medium whitespace-nowrap text-gray-950 tabular-nums dark:text-gray-50">
									{run.recommendedCount} of {run.totalQueries}
								</td>
								{rivalName ? (
									<td className="py-2.5 pl-3 text-right align-middle whitespace-nowrap text-gray-600 tabular-nums dark:text-gray-400">
										{run.topRival ? (
											<>
												{run.topRival.name !== rivalName ? (
													<span className="block text-xs text-gray-500">
														{run.topRival.name}
													</span>
												) : null}
												{run.topRival.recommendedCount} of {run.totalQueries}
											</>
										) : (
											"None"
										)}
									</td>
								) : null}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
