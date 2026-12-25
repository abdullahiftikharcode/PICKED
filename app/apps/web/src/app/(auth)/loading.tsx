import { PANEL } from "@/components/picked/primitives";
import { cn } from "@picked/utils";

/** A quiet placeholder block; holds still for people who turn motion off. */
function Bar({ className }: { className?: string }) {
	return (
		<div
			className={cn(
				"animate-pulse rounded-md bg-stone-100 motion-reduce:animate-none dark:bg-white/10",
				className,
			)}
		/>
	);
}

const ROW_KEYS = ["row-1", "row-2", "row-3", "row-4"] as const;

/** Shown while any dashboard page loads: the page title, its summary, then one panel, in the real layout. */
export default function Loading() {
	return (
		<div className="min-h-full bg-white dark:bg-neutral-950" aria-busy="true">
			<p className="sr-only" role="status">
				Loading
			</p>
			<div className="mx-auto w-full max-w-[1120px] space-y-8 px-5 pt-8 pb-20 sm:space-y-10 sm:px-8 sm:pt-10 lg:px-12">
				<header className="space-y-4">
					<Bar className="h-9 w-56 rounded-lg sm:h-10 sm:w-72" />
					<div className="max-w-[62ch] space-y-2.5">
						<Bar className="h-4 w-full" />
						<Bar className="h-4 w-2/3" />
					</div>
				</header>

				<div className={PANEL}>
					<div className="space-y-2.5 px-5 pt-6 pb-5 sm:px-8 sm:pt-7 sm:pb-6">
						<Bar className="h-5 w-40" />
						<Bar className="h-3.5 w-full max-w-md" />
					</div>
					<div className="grid gap-6 border-t border-stone-200 px-5 py-6 sm:grid-cols-3 sm:px-8 sm:py-7 dark:border-white/10">
						{["a", "b", "c"].map((k) => (
							<div key={k} className="space-y-3">
								<Bar className="h-3.5 w-24" />
								<Bar className="h-8 w-28 rounded-lg" />
							</div>
						))}
					</div>
					<ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
						{ROW_KEYS.map((key, i) => (
							<li
								key={key}
								className="flex items-center gap-4 px-5 py-4 sm:px-8"
							>
								<Bar className="h-4 w-1/3 max-w-56" />
								<Bar className={cn("ml-auto h-4", i % 2 ? "w-20" : "w-28")} />
							</li>
						))}
					</ul>
				</div>
			</div>
		</div>
	);
}
