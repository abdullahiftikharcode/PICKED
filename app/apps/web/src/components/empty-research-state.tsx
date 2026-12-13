"use client";

import { useWorkspaceMode, withWorkspaceBase } from "@/components/picked/workspace-mode";
import { Button, Card } from "@picked/ui";
import { Compass, Globe2, Route, SearchCheck, Sparkles } from "lucide-react";
import Link from "next/link";

export type EmptyResearchKind =
	| "overview"
	| "discovery"
	| "investigation"
	| "journey";

const KIND_META: Record<
	EmptyResearchKind,
	{
		icon: typeof Compass;
		badge: string;
		defaultTitle: string;
		defaultDescription: string;
	}
> = {
	overview: {
		icon: Sparkles,
		badge: "Awaiting first audit",
		defaultTitle: "No visibility research run yet",
		defaultDescription:
			"Run an AI discovery audit to measure pick rate, top competitors, verified web sources, and website friction.",
	},
	discovery: {
		icon: Compass,
		badge: "No AI runs captured",
		defaultTitle: "No AI discovery data yet",
		defaultDescription:
			"Customer-intent searches have not been tested across ChatGPT, Perplexity, or Gemini yet.",
	},
	investigation: {
		icon: SearchCheck,
		badge: "No web evidence yet",
		defaultTitle: "No competitor investigation yet",
		defaultDescription:
			"Once AI search checks run, PICKED investigates citing pages, local directories, and competitor sources here.",
	},
	journey: {
		icon: Route,
		badge: "No walkthrough yet",
		defaultTitle: "No website journey data yet",
		defaultDescription:
			"Run an observer-only shopper walkthrough to detect menu, pricing, location, and checkout friction.",
	},
};

export function EmptyResearchState({
	kind,
	businessName,
	title,
	description,
	ctaHref = "/onboarding",
	ctaLabel = "Set up and run an audit",
}: {
	kind: EmptyResearchKind;
	businessName?: string;
	title?: string;
	description?: string;
	ctaHref?: string;
	ctaLabel?: string;
}) {
	const { isDemo, basePath } = useWorkspaceMode();
	const meta = KIND_META[kind];
	const Icon = meta.icon;
	const targetHref = isDemo ? "/signup" : withWorkspaceBase(basePath, ctaHref);
	const targetLabel = isDemo ? "Audit your own business" : ctaLabel;

	return (
		<Card className="relative overflow-hidden p-8 sm:p-10">
			<div className="mx-auto flex max-w-md flex-col items-center text-center">
				{/* Smooth GPU-only animated radar motif */}
				<div className="relative mb-6 flex h-20 w-20 items-center justify-center">
					<span
						aria-hidden="true"
						className="picked-radar-ring absolute inset-0 rounded-full border border-emerald-500/35"
					/>
					<span
						aria-hidden="true"
						className="picked-radar-ring-delayed absolute inset-2 rounded-full border border-emerald-500/25"
					/>
					<div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-gray-200/80 bg-stone-50 shadow-xs dark:border-gray-800 dark:bg-neutral-900">
						<Icon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
					</div>
				</div>

				<span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200/80 bg-stone-50 px-3 py-0.5 text-[11px] font-medium text-gray-600 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-300">
					<Globe2 className="h-3 w-3 text-emerald-600" />
					{meta.badge}
				</span>

				<h2 className="mt-3 text-lg font-semibold tracking-tight text-gray-950 dark:text-gray-50">
					{title ?? meta.defaultTitle}
				</h2>

				<p className="mt-2 max-w-[46ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
					{description ?? meta.defaultDescription}
					{businessName ? ` Target: ${businessName}.` : ""}
				</p>

				{/* Subtle skeleton shimmer bars hinting upcoming metrics without fake values */}
				<div className="mt-6 grid w-full grid-cols-3 gap-2.5 opacity-60">
					<div className="h-8 animate-pulse rounded-[var(--app-radius)] bg-stone-100 dark:bg-neutral-900" />
					<div className="h-8 animate-pulse rounded-[var(--app-radius)] bg-stone-100 [animation-delay:200ms] dark:bg-neutral-900" />
					<div className="h-8 animate-pulse rounded-[var(--app-radius)] bg-stone-100 [animation-delay:400ms] dark:bg-neutral-900" />
				</div>

				<div className="mt-6">
					<Button asChild size="sm">
						<Link href={targetHref}>
							{targetLabel}
						</Link>
					</Button>
				</div>
			</div>
		</Card>
	);
}
