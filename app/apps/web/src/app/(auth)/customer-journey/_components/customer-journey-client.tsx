"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import {
	Page,
	PageIntro,
	Section,
	SourceLink,
	Verdict,
	domainOf,
} from "@/components/picked/primitives";
import { useWorkspaceMode, withWorkspaceBase } from "@/components/picked/workspace-mode";
import type { PickedBundle, PickedJourneyResult } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The app resets focus outlines globally, so links bring their own visible focus.
 * Standalone links get a 36 px tap height on mobile.
 */
const LINK =
	"min-h-9 rounded-sm sm:min-h-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

/** What a customer usually looks for, matched against the agent's "missing information" notes. */
const LOOKED_FOR: Array<[RegExp, string]> = [
	[/price|pkr|cost/i, "prices"],
	[/hour|timing/i, "opening hours"],
	[/deliver/i, "delivery details"],
	[/phone|contact|whatsapp/i, "a contact number"],
];

function joinWithOr(items: string[]): string {
	if (items.length <= 1) return items[0] ?? "";
	return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** What the customer could not see, in plain words ("prices", "opening hours"). */
function missedThings(journey: PickedJourneyResult): string[] {
	const missingText = journey.missingInformation.join(" ");
	return LOOKED_FOR.filter(([pattern]) => pattern.test(missingText)).map(([, label]) => label);
}

/** "Multi-step picker ..." -> "multi-step picker ...", leaving names and acronyms alone. */
function lowerFirst(text: string): string {
	return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/**
 * The page's one-sentence finding: what a customer runs into first (the agent's first friction point),
 * falling back to what they could not find.
 */
function journeyFinding(journey: PickedJourneyResult): string {
	const site = domainOf(journey.websiteUrl);
	const friction = journey.frictionPoints[0]?.trim().replace(/\.$/, "");
	if (friction) return `What a customer runs into on ${site}: ${lowerFirst(friction)}.`;

	const missed = missedThings(journey);
	const steps = journey.stepCount ?? null;

	if (journey.goalCompleted) {
		const base = `A customer did what they came to do on ${site}${steps ? ` in ${steps} steps` : ""}`;
		return missed.length > 0 ? `${base}, but could not find ${joinWithOr(missed)}.` : `${base}.`;
	}
	const after = steps ? ` after ${steps} steps` : "";
	return missed.length > 0
		? `A customer could not find ${joinWithOr(missed)} on ${site}${after}.`
		: `A customer could not finish what they came to do on ${site}${after}.`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12:19 am, 13 Dec", built by hand so server and browser render the same text. */
function formatWhen(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	const h = date.getHours();
	const m = String(date.getMinutes()).padStart(2, "0");
	return `${h % 12 || 12}:${m} ${h >= 12 ? "pm" : "am"}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function formatDuration(seconds?: number): string | null {
	if (seconds == null || !Number.isFinite(seconds)) return null;
	const total = Math.round(seconds);
	if (total < 60) return `${total} s`;
	const minutes = Math.floor(total / 60);
	const rest = total % 60;
	return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

/** "sampleBurgersAndPrices" -> "Sample burgers and prices" */
function humanizeKey(key: string): string {
	const spaced = key
		.replace(/[_-]+/g, " ")
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.trim()
		.toLowerCase();
	return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** "foodpanda.pk/restaurant/smash-gulberg": domain plus path, so two links to one site differ. */
function shortUrl(url: string): string {
	try {
		const u = new URL(url);
		const path = u.pathname.replace(/\/$/, "");
		return `${u.hostname.replace(/^www\./, "")}${path}`;
	} catch {
		return url;
	}
}

function formatValue(value: unknown): string {
	if (Array.isArray(value)) return value.map((v) => formatValue(v)).join(", ");
	if (value !== null && typeof value === "object") return JSON.stringify(value);
	return String(value);
}

/** The agent sometimes numbers its own steps ("1. Opened ..."); the list numbers them already. */
function cleanStep(step: string): string {
	return step.replace(/^\s*\d+[.)]\s*/, "");
}

/** The plain-words version of item `idx` when Stage 05 wrote one, else the agent's raw note. */
function plainAt(plain: string[] | undefined, raw: string[], idx: number): string {
	const text = plain?.[idx]?.trim();
	return text ? text : (raw[idx] ?? "");
}

/** A row in a short list whose dot color carries meaning. */
function MarkedRow({ tone, children }: { tone: "bad" | "warn"; children: ReactNode }) {
	return (
		<li className="flex gap-3 py-3 first:pt-0 last:pb-0">
			<span
				aria-hidden
				className={cn(
					"mt-[0.55rem] size-1.5 shrink-0 rounded-full",
					tone === "bad" ? "bg-rose-500" : "bg-amber-500",
				)}
			/>
			<span className="text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">{children}</span>
		</li>
	);
}

export function CustomerJourneyClient({ bundle }: { bundle: PickedBundle }) {
	const { isDemo, basePath } = useWorkspaceMode();
	const { business, customerJourneys, actions } = bundle;
	const journey = customerJourneys[0];

	if (!journey) {
		return (
			<Page>
				<PageIntro
					eyebrow={isDemo ? "SMASH demo · Browser Use persona" : "Browser Use · observer-only persona"}
					title="Customer journey"
					summary="What happens when a customer tries to order on your website."
				/>
				<EmptyResearchState
					kind="journey"
					businessName={business.id !== "unconfigured" ? business.name : undefined}
				/>
			</Page>
		);
	}

	const discoveredEntries = Object.entries(journey.discoveredInformation ?? {});
	const duration = formatDuration(journey.durationSeconds);
	const model = (journey as PickedJourneyResult & { model?: string }).model;
	const effort =
		journey.stepCount != null
			? `${journey.stepCount} steps${duration ? ` in ${duration}` : ""}`
			: duration
				? `Took ${duration}`
				: null;
	const metaParts = [
		model ? `Robot shopper (${model})` : "Robot shopper",
		effort,
		`Ran at ${formatWhen(journey.collectedAt)}`,
	].filter((part): part is string => Boolean(part));
	const hasBlockers =
		journey.missingInformation.length > 0 || journey.frictionPoints.length > 0;
	const missed = missedThings(journey);
	const plain = journey.plain;
	const headline = journey.headline?.trim() || plain?.headline?.trim() || journeyFinding(journey);
	const advice = plain?.advice?.trim() || journey.finalRecommendation;

	return (
		<Page>
			<PageIntro
				eyebrow={isDemo ? "SMASH demo · Browser Use persona" : "Browser Use · observer-only persona"}
				title="Customer journey"
				summary={headline}
			/>

			{/* The test: who, what they wanted, and whether they got it */}
			<Section>
				<div className="space-y-6">
					<div className="flex flex-wrap items-center gap-x-5 gap-y-2">
						<Verdict tone={journey.goalCompleted ? "good" : "bad"}>
							{journey.goalCompleted ? "Customer got through" : "Customer got stuck"}
						</Verdict>
						<p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 tabular-nums dark:text-gray-400">
							{metaParts.map((part) => (
								<span key={part}>{part}</span>
							))}
						</p>
					</div>

					<dl className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10">
						<div className="space-y-1.5">
							<dt className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">The robot shopper played</dt>
							<dd className="text-base font-semibold text-gray-900 lg:text-lg dark:text-gray-100">
								{journey.personaName}
							</dd>
						</div>
						<div className="space-y-1.5">
							<dt className="text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">Their goal</dt>
							<dd className="max-w-[68ch] text-lg leading-snug font-medium text-pretty text-gray-950 sm:text-xl lg:text-[1.375rem] dark:text-gray-50">
								{journey.personaObjective}
							</dd>
						</div>
					</dl>

				</div>
			</Section>

			{/* Key friction: what they could not find, what got in the way, what to do */}
			<Section
				title={hasBlockers ? "What stopped the customer" : "What the customer saw"}
				description={
					hasBlockers
						? `What got in the way on ${business.name}'s website, and what the customer could not find.`
						: "The agent found no missing information or friction."
				}
			>
				<div className="space-y-6">
					{journey.frictionPoints.length > 0 || journey.missingInformation.length > 0 ? (
						<div
							className={cn(
								"grid grid-cols-1 gap-6",
								journey.frictionPoints.length > 0 && journey.missingInformation.length > 0 && "lg:grid-cols-2",
							)}
						>
							{journey.frictionPoints.length > 0 ? (
								<div className="space-y-3 rounded-xl border border-gray-100 bg-stone-50/40 p-5 dark:border-white/10 dark:bg-white/[0.02]">
									<h3 className="text-sm font-semibold text-gray-700 lg:text-[15px] dark:text-gray-300">Got in the way</h3>
									<ul className="divide-y divide-gray-100 text-[15px] dark:divide-white/10">
										{journey.frictionPoints.map((item, idx) => (
											<MarkedRow key={item} tone="bad">
												{plainAt(plain?.friction, journey.frictionPoints, idx)}
											</MarkedRow>
										))}
									</ul>
								</div>
							) : null}

							{journey.missingInformation.length > 0 ? (
								<div className="space-y-3 rounded-xl border border-gray-100 bg-stone-50/40 p-5 dark:border-white/10 dark:bg-white/[0.02]">
									<h3 className="text-sm font-semibold text-gray-700 lg:text-[15px] dark:text-gray-300">Could not find</h3>
									<ul className="divide-y divide-gray-100 text-[15px] dark:divide-white/10">
										{journey.missingInformation.map((item, idx) => (
											<MarkedRow key={item} tone="bad">
												{plainAt(plain?.missing, journey.missingInformation, idx)}
											</MarkedRow>
										))}
									</ul>
								</div>
							) : null}
						</div>
					) : null}

					<div className="rounded-xl bg-stone-50 px-5 py-4 lg:px-6 lg:py-5 dark:bg-white/5">
						<p className="text-sm font-semibold text-gray-950 lg:text-[15px] dark:text-gray-50">
							What a customer must do to see a price
						</p>
						<p className="mt-0.5 text-xs text-gray-500 lg:text-[13px] dark:text-gray-400">
							Every extra step loses customers.
						</p>
						<p className="mt-1.5 max-w-[82ch] text-[15px] leading-relaxed text-gray-700 lg:text-base dark:text-gray-300">
							{advice}
						</p>
					</div>
				</div>
			</Section>

			<div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
				{/* Step timeline */}
				<Section
					title="Step by step"
					description={
						journey.stepCount != null && journey.stepCount > journey.steps.length
							? `The key moments from the agent's ${journey.stepCount} steps on ${business.name}'s website, in order.`
							: `What the customer did on ${business.name}'s website, in order.`
					}
				>
					<ol className="space-y-0">
						{journey.steps.map((step, idx) => (
							<li key={`${idx}-${step}`} className="relative flex gap-4 pb-5">
								<span
									aria-hidden
									className="absolute top-7 bottom-0 left-3 w-px bg-gray-200 dark:bg-white/10"
								/>
								<span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-600 tabular-nums dark:bg-white/10 dark:text-gray-300">
									{idx + 1}
								</span>
								<p className="pt-0.5 text-sm leading-relaxed text-gray-700 lg:text-[15px] dark:text-gray-300">
									{plain?.steps?.[idx]?.trim() || cleanStep(step)}
								</p>
							</li>
						))}
						<li className="flex gap-4">
							<span
								aria-hidden
								className={cn(
									"flex size-6 shrink-0 items-center justify-center rounded-full",
									journey.goalCompleted
										? "bg-emerald-50 dark:bg-emerald-500/10"
										: "bg-rose-50 dark:bg-rose-500/10",
								)}
							>
								<span
									className={cn(
										"size-2 rounded-full",
										journey.goalCompleted ? "bg-emerald-500" : "bg-rose-500",
									)}
								/>
							</span>
							<p
								className={cn(
									"pt-0.5 text-sm font-medium",
									journey.goalCompleted
										? "text-emerald-700 dark:text-emerald-400"
										: "text-rose-700 dark:text-rose-400",
								)}
							>
								{journey.goalCompleted
									? "Got what they came for"
									: missed.length > 0
										? `Stuck here, no ${joinWithOr(missed)} seen yet`
										: "Stuck here"}
							</p>
						</li>
					</ol>
				</Section>

				{/* What the agent did find */}
				<Section
					title="What the customer found"
					description="Facts the robot shopper could read on the live website."
				>
					{discoveredEntries.length > 0 ? (
						<dl className="divide-y divide-gray-100 dark:divide-white/10">
							{discoveredEntries.map(([key, value]) => (
								<div key={key} className="space-y-1 py-3 first:pt-0 last:pb-0">
									<dt className="text-xs text-gray-500 dark:text-gray-400">{humanizeKey(key)}</dt>
									<dd className="text-sm leading-relaxed text-gray-800 dark:text-gray-200">
										{typeof value === "string" && /^https?:\/\/\S+$/.test(value) ? (
											<SourceLink url={value} label={shortUrl(value)} className={LINK} />
										) : (
											formatValue(value)
										)}
									</dd>
								</div>
							))}
						</dl>
					) : (
						<p className="text-sm text-gray-500">The agent did not record any facts.</p>
					)}
				</Section>
			</div>

			{/* The fixes live on the fix kit page; one line points there. */}
			<p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[15px] text-gray-600 dark:text-gray-400">
				{actions.length > 0
					? `${actions.length} ${actions.length === 1 ? "fix is" : "fixes are"} ready, most important first.`
					: "The fixes for this page are on the fix kit page."}
				<Link
					href={withWorkspaceBase(basePath, "/fix-kit")}
					className={cn(
						LINK,
						"inline-flex items-center font-medium text-gray-950 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-500 dark:text-gray-50 dark:decoration-gray-600",
					)}
				>
					See what to fix
				</Link>
			</p>
		</Page>
	);
}
