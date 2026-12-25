import { buttonClass } from "@/components/picked/primitives";
import { useSafeSearchParams } from "@/lib/navigation/use-safe-search-params";
import { ProviderModelSelect, TimeRangeSelect } from "@picked/ui";
import { cn, getFaviconUrls } from "@picked/utils";
import { FilterX } from "lucide-react";
import { useRouter } from "next/navigation";

/** Same control as every input in the dashboard: 40 px, hairline ring, dark focus ring. */
const CONTROL =
	"h-10 rounded-lg bg-white px-3 text-sm text-gray-950 shadow-none ring-1 ring-inset ring-stone-300 hover:bg-stone-50 focus:ring-2 focus:ring-gray-950 dark:bg-white/5 dark:text-gray-100 dark:ring-white/15 dark:hover:bg-white/10";

export function DashboardFilters({
	brandName,
	brandDomain,
	modelFilter,
	setModelFilter,
	timeFilter,
	setTimeFilter,
}: {
	brandName: string;
	brandDomain: string;
	modelFilter: string;
	setModelFilter: (v: string) => void;
	timeFilter: "all" | "7d" | "14d" | "30d";
	setTimeFilter: (v: "all" | "7d" | "14d" | "30d") => void;
}) {
	const router = useRouter();
	const searchParams = useSafeSearchParams();
	const faviconUrls = getFaviconUrls(brandDomain);

	const clearFilters = () => {
		const params = new URLSearchParams(searchParams.toString());
		params.delete("model");
		params.delete("time");

		setModelFilter("All Models");
		setTimeFilter("all");

		const query = params.toString();
		router.push(query ? `?${query}` : "?", { scroll: false });
	};

	const filtered = modelFilter !== "All Models" || timeFilter !== "all";

	return (
		<div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
			{/* The business these figures are for */}
			<div className="flex h-10 w-full max-w-full min-w-0 items-center gap-2 rounded-lg bg-stone-50 px-3 text-sm ring-1 ring-stone-200 ring-inset sm:w-auto sm:max-w-[240px] dark:bg-white/5 dark:ring-white/10">
				{faviconUrls[0] && (
					<img
						src={faviconUrls[0]}
						alt=""
						className="size-4 rounded-sm"
						onError={(e) => {
							(e.target as HTMLImageElement).style.display = "none";
						}}
					/>
				)}
				<span className="truncate font-medium text-gray-950 dark:text-gray-100">
					{brandName}
				</span>
			</div>

			<ProviderModelSelect
				value={modelFilter}
				onValueChange={setModelFilter}
				triggerClassName={cn(CONTROL, "w-full sm:w-auto")}
				contentClassName="z-[9999]"
			/>

			<TimeRangeSelect
				value={timeFilter}
				onValueChange={setTimeFilter}
				triggerClassName={cn(CONTROL, "w-full sm:w-auto")}
			/>

			{filtered ? (
				<button
					type="button"
					onClick={clearFilters}
					className={buttonClass("ghost", "md", "w-full sm:w-auto")}
				>
					<FilterX strokeWidth={1.75} aria-hidden />
					Clear filters
				</button>
			) : null}
		</div>
	);
}
