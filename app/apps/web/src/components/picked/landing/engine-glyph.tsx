import { cn } from "@picked/utils";

// PICKED's 3x3 geometric dot glyph marking Olostep + discovery engine surfaces.
const LIT = [0, 1, 2, 4, 5, 8];

export function EngineGlyph({
	className,
	dot = "size-[3px]",
	tone = "emerald",
}: {
	className?: string;
	dot?: string;
	tone?: "emerald" | "white";
}) {
	const [on, off] =
		tone === "white" ? ["bg-white", "bg-white/35"] : ["bg-emerald-400", "bg-emerald-400/25"];

	return (
		<span aria-hidden className={cn("inline-grid shrink-0 grid-cols-3 gap-[2px]", className)}>
			{Array.from({ length: 9 }, (_, i) => (
				<span key={i} className={cn("rounded-full", dot, LIT.includes(i) ? on : off)} />
			))}
		</span>
	);
}
