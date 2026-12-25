import {
	PANEL,
	Page,
	StatRow,
	buttonClass,
} from "@/components/picked/primitives";
import { Skeleton } from "@picked/ui";
import { cn } from "@picked/utils";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Loading and empty states for the overview, in the same panel system as the page:
 * one sentence of what happened, then the next action.
 */

function StatePanel({
	title,
	children,
	action,
}: { title: string; children: ReactNode; action?: ReactNode }) {
	return (
		<section className={cn(PANEL, "px-6 py-10 sm:px-10 sm:py-14")}>
			<div className="max-w-[34rem] space-y-2">
				<h2 className="font-display text-[1.375rem] leading-snug font-semibold tracking-[-0.025em] text-balance text-gray-950 dark:text-gray-50">
					{title}
				</h2>
				<p className="text-[0.9375rem] leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
					{children}
				</p>
			</div>
			{action ? (
				<div className="mt-6 flex flex-wrap items-center gap-2">{action}</div>
			) : null}
		</section>
	);
}

const STAT_KEYS = ["stat-a", "stat-b", "stat-c"] as const;
const ROW_KEYS = ["row-a", "row-b", "row-c"] as const;
const TILE_KEYS = Array.from({ length: 6 }, (_, i) => `tile-${i}`);

/** Same shapes as the loaded overview: intro, figures, answer grid, two panels. */
export function DashboardSkeleton() {
	return (
		<Page>
			<div className="space-y-3" aria-hidden>
				<Skeleton className="h-10 w-full max-w-[32rem] rounded-lg" />
				<Skeleton className="h-4 w-full max-w-[40rem] rounded" />
			</div>

			<div className={PANEL} aria-busy="true" aria-label="Loading the overview">
				<div className="px-6 py-1 sm:px-8 sm:py-8">
					<StatRow>
						{STAT_KEYS.map((key) => (
							<div key={key} className="space-y-3">
								<Skeleton className="h-3.5 w-24 rounded" />
								<Skeleton className="h-8 w-28 rounded-md" />
								<Skeleton className="h-3.5 w-40 rounded" />
							</div>
						))}
					</StatRow>
				</div>
				<div className="space-y-3 border-t border-stone-200 px-6 py-7 sm:px-8 dark:border-white/10">
					{ROW_KEYS.map((row) => (
						<div key={row} className="flex items-center gap-1.5">
							<Skeleton className="mr-3 h-3.5 w-16 rounded" />
							{TILE_KEYS.map((tile) => (
								<Skeleton
									key={tile}
									className="size-7 rounded-md sm:size-10 sm:rounded-lg"
								/>
							))}
						</div>
					))}
				</div>
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<Skeleton className="h-72 rounded-2xl" />
				<Skeleton className="h-72 rounded-2xl" />
			</div>
		</Page>
	);
}

export function NoWorkspaceState() {
	return (
		<Page>
			<StatePanel title="Pick a workspace">
				The overview shows one business at a time. Choose a workspace from the
				sidebar to see its answers.
			</StatePanel>
		</Page>
	);
}

export function EmptyState({ workspaceId }: { workspaceId: string }) {
	return (
		<StatePanel
			title="No answers yet"
			action={
				<Link
					href={`/prompts?workspace=${workspaceId}`}
					className={buttonClass("primary")}
				>
					Add your questions
				</Link>
			}
		>
			Add the questions your customers ask, then run them. Your rank, top rivals
			and the sources AI reads will show up here.
		</StatePanel>
	);
}

export function FilteredDashboardState({
	workspaceId,
	modelFilter,
}: {
	workspaceId: string;
	modelFilter: string;
}) {
	const isModelSpecific = modelFilter !== "All Models";

	return (
		<StatePanel
			title={
				isModelSpecific
					? "No answers from this model yet"
					: "No answers match these filters"
			}
			action={
				<Link
					href={`/prompts?workspace=${workspaceId}`}
					className={buttonClass("secondary")}
				>
					Open your questions
				</Link>
			}
		>
			{isModelSpecific
				? "Pick another model, or run your questions on this one."
				: "Pick another model or a longer time range."}
		</StatePanel>
	);
}

export function NoAnalysisState({ workspaceId }: { workspaceId: string }) {
	return (
		<StatePanel
			title="Answers collected, not read yet"
			action={
				<Link
					href={`/prompts?workspace=${workspaceId}`}
					className={buttonClass("primary")}
				>
					Open your questions
				</Link>
			}
		>
			The answers are in, but they have not been analyzed. Run the analysis to
			fill in this overview.
		</StatePanel>
	);
}
