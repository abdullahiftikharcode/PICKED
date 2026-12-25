"use client";

import { EmptyResearchState } from "@/components/empty-research-state";
import {
	PANEL,
	Page,
	PageIntro,
	Section,
	SourceLink,
	Stat,
	StatRow,
	Verdict,
	buttonClass,
	domainOf,
} from "@/components/picked/primitives";
import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
import type { PickedBundle, PickedJourneyResult } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The app resets focus outlines globally, so links bring their own visible focus.
 * Standalone links get a 36 px tap height on mobile.
 */
const LINK =
	"min-h-9 rounded-sm sm:min-h-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-gray-100";

/** Hairline used between sub-areas of one panel. */
const RULE = "border-stone-200 dark:border-white/10";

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
	return LOOKED_FOR.filter(([pattern]) => pattern.test(missingText)).map(
		([, label]) => label,
	);
}

/** "Multi-step picker ..." -> "multi-step picker ...", leaving names and acronyms alone. */
function lowerFirst(text: string): string {
	return /^[A-Z][a-z]/.test(text)
		? text.charAt(0).toLowerCase() + text.slice(1)
		: text;
}

/**
 * The page's one-sentence finding: what a customer runs into first (the agent's first friction point),
 * falling back to what they could not find.
 */
function journeyFinding(journey: PickedJourneyResult): string {
	const site = domainOf(journey.websiteUrl);
	const friction = journey.frictionPoints[0]?.trim().replace(/\.$/, "");
	if (friction)
		return `What a customer runs into on ${site}: ${lowerFirst(friction)}.`;

	const missed = missedThings(journey);
	const steps = journey.stepCount ?? null;

	if (journey.goalCompleted) {
		const base = `A customer did what they came to do on ${site}${steps ? ` in ${steps} steps` : ""}`;
		return missed.length > 0
			? `${base}, but could not find ${joinWithOr(missed)}.`
			: `${base}.`;
	}
	const after = steps ? ` after ${steps} steps` : "";
	return missed.length > 0
		? `A customer could not find ${joinWithOr(missed)} on ${site}${after}.`
		: `A customer could not finish what they came to do on ${site}${after}.`;
}

/** The verdict, as the page title: did the robot shopper get what it came for? */
function verdictTitle(
	journey: PickedJourneyResult,
	missed: string[],
	site: string,
): string {
	if (journey.goalCompleted)
		return `The robot shopper got what it came for on ${site}`;
	if (missed.length > 0)
		return `The robot shopper stopped before seeing ${joinWithOr(missed)}`;
	return `The robot shopper could not finish on ${site}`;
}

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

/** The agent sometimes numbers its own steps ("1. Opened ..."); the timeline numbers them already. */
function cleanStep(step: string): string {
	return step.replace(/^\s*\d+[.)]\s*/, "");
}

/** The plain-words version of item `idx` when Stage 05 wrote one, else the agent's raw note. */
function plainAt(
	plain: string[] | undefined,
	raw: string[],
	idx: number,
): string {
	const text = plain?.[idx]?.trim();
	return text ? text : (raw[idx] ?? "");
}

/** A row in a short list whose dot colour carries meaning. */
function MarkedRow({ children }: { children: ReactNode }) {
	return (
		<li className="flex gap-3 py-3 first:pt-0 last:pb-0">
			<span
				aria-hidden
				className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-rose-500"
			/>
			<span className="text-[0.9375rem] leading-relaxed text-gray-950 dark:text-gray-100">
				{children}
			</span>
		</li>
	);
}

function ListBlock({
	title,
	children,
}: { title: string; children: ReactNode }) {
	return (
		<div>
			<h3 className="text-sm text-gray-500 dark:text-gray-400">{title}</h3>
			<ul className="mt-3 divide-y divide-stone-200 dark:divide-white/10">
				{children}
			</ul>
		</div>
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
					eyebrow={
						isDemo
							? "SMASH demo · Browser Use persona"
							: "Browser Use · observer-only persona"
					}
					title="Customer journey"
					summary="What happens when a customer tries to order on your website."
				/>
				<EmptyResearchState
					kind="journey"
					businessName={
						business.id !== "unconfigured" ? business.name : undefined
					}
				/>
			</Page>
		);
	}

	const site = domainOf(journey.websiteUrl);
	const discoveredEntries = Object.entries(journey.discoveredInformation ?? {});
	const duration = formatDuration(journey.durationSeconds);
	const model = (journey as PickedJourneyResult & { model?: string }).model;
	const hasBlockers =
		journey.missingInformation.length > 0 || journey.frictionPoints.length > 0;
	const missed = missedThings(journey);
	const plain = journey.plain;
	const headline =
		journey.headline?.trim() ||
		plain?.headline?.trim() ||
		journeyFinding(journey);
	const advice = plain?.advice?.trim() || journey.finalRecommendation;
	const stepCount = journey.stepCount ?? journey.steps.length;
	const showsKeyMoments =
		journey.stepCount != null && journey.stepCount > journey.steps.length;
	const done = journey.goalCompleted;

	const verdictLabel = done
		? "Reached the goal"
		: missed.length > 0
			? `Stopped before ${missed[0]}`
			: "Did not reach the goal";
	const endLabel = done
		? "Got what it came for"
		: missed.length > 0
			? `Stopped here, no ${joinWithOr(missed)} seen yet`
			: "Stopped here";

	return (
		<Page>
			<PageIntro
				eyebrow={
					isDemo
						? "SMASH demo · Browser Use persona"
						: "Browser Use · observer-only persona"
				}
				title={verdictTitle(journey, missed, site)}
				summary={headline}
				actions={
					<a
						href={journey.websiteUrl}
						target="_blank"
						rel="noreferrer"
						className={buttonClass("secondary")}
					>
						Open {site}
						<ArrowUpRight strokeWidth={1.75} aria-hidden />
					</a>
				}
			/>

			{/* The test run: who the robot shopper played, what it wanted, and the result in three figures */}
			<section aria-label="The test run" className={PANEL}>
				<div className="p-6 sm:p-8">
					<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
						<Verdict tone={done ? "good" : "bad"}>{verdictLabel}</Verdict>
						<p className="text-[0.8125rem] text-gray-500 tabular-nums dark:text-gray-400">
							{model ? `Robot shopper (${model}), ran at ` : "Ran at "}
							{formatWhen(journey.collectedAt)}
						</p>
					</div>
					<dl className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-10">
						<div className="min-w-0 space-y-1">
							<dt className="text-sm text-gray-500 dark:text-gray-400">
								The robot shopper played
							</dt>
							<dd className="text-[1.0625rem] leading-snug font-medium text-gray-950 dark:text-gray-50">
								{journey.personaName}
							</dd>
						</div>
						<div className="min-w-0 space-y-1">
							<dt className="text-sm text-gray-500 dark:text-gray-400">
								Its goal
							</dt>
							<dd className="max-w-[60ch] text-[1.0625rem] leading-snug font-medium text-pretty text-gray-950 dark:text-gray-50">
								{journey.personaObjective}
							</dd>
						</div>
					</dl>
				</div>
				<div className={cn("border-t px-6 py-1 sm:px-8 sm:py-7", RULE)}>
					<StatRow>
						<Stat
							label="Steps taken"
							value={stepCount}
							hint={
								showsKeyMoments
									? `${journey.steps.length} key moments shown below`
									: undefined
							}
						/>
						<Stat
							label="Time on the website"
							value={duration ?? "Not timed"}
							hint={`On ${site}`}
						/>
						<Stat
							label="Goal reached"
							value={done ? "Yes" : "No"}
							tone={done ? "good" : "bad"}
							hint={
								done
									? "Got what it came for"
									: missed.length > 0
										? `No ${joinWithOr(missed)} seen`
										: "Could not finish"
							}
						/>
					</StatRow>
				</div>
			</section>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
				{/* Step timeline: it is a sequence, so it is numbered */}
				<Section
					title="Step by step"
					description={
						showsKeyMoments
							? `The key moments from the robot shopper's ${journey.stepCount} steps, in order.`
							: `What the robot shopper did on ${business.name}'s website, in order.`
					}
				>
					<ol>
						{journey.steps.map((step, idx) => {
							const raw = cleanStep(step);
							const said = plain?.steps?.[idx]?.trim();
							return (
								<li key={`${idx}-${step}`} className="relative flex gap-4 pb-6">
									<span
										aria-hidden
										className="absolute top-7 bottom-0 left-[13.5px] w-px bg-stone-200 dark:bg-white/10"
									/>
									<span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-[0.8125rem] font-medium text-gray-700 tabular-nums ring-1 ring-stone-300 dark:bg-neutral-900 dark:text-gray-300 dark:ring-white/15">
										{idx + 1}
									</span>
									<div className="min-w-0 pt-1">
										<p className="text-[0.9375rem] leading-snug text-gray-950 dark:text-gray-100">
											{said || raw}
										</p>
										{said && said !== raw ? (
											<p className="mt-1 font-mono text-xs leading-relaxed break-words text-gray-500 dark:text-gray-400">
												{raw}
											</p>
										) : null}
									</div>
								</li>
							);
						})}
						<li className="flex gap-4">
							<span
								aria-hidden
								className={cn(
									"flex size-7 shrink-0 items-center justify-center rounded-full ring-1",
									done
										? "bg-emerald-50 ring-emerald-600/20 dark:bg-emerald-500/10"
										: "bg-rose-50 ring-rose-600/20 dark:bg-rose-500/10",
								)}
							>
								<span
									className={cn(
										"size-2 rounded-full",
										done ? "bg-emerald-500" : "bg-rose-500",
									)}
								/>
							</span>
							<p
								className={cn(
									"pt-1 text-[0.9375rem] leading-snug font-medium",
									done
										? "text-emerald-700 dark:text-emerald-400"
										: "text-rose-700 dark:text-rose-400",
								)}
							>
								{endLabel}
							</p>
						</li>
					</ol>
				</Section>

				{/* What got in the way, what was missing, and what a customer has to do */}
				<Section
					title={hasBlockers ? "What stopped it" : "What the robot shopper saw"}
					description={
						hasBlockers
							? `What got in the way on ${business.name}'s website, and what it could not find.`
							: "The robot shopper found no missing information or friction."
					}
				>
					<div className="space-y-7">
						{journey.frictionPoints.length > 0 ? (
							<ListBlock title="Got in the way">
								{journey.frictionPoints.map((item, idx) => (
									<MarkedRow key={item}>
										{plainAt(plain?.friction, journey.frictionPoints, idx)}
									</MarkedRow>
								))}
							</ListBlock>
						) : null}

						{journey.missingInformation.length > 0 ? (
							<ListBlock title="Could not find">
								{journey.missingInformation.map((item, idx) => (
									<MarkedRow key={item}>
										{plainAt(plain?.missing, journey.missingInformation, idx)}
									</MarkedRow>
								))}
							</ListBlock>
						) : null}

						{advice ? (
							<div className="rounded-xl bg-stone-50 px-5 py-4 ring-1 ring-stone-200/70 dark:bg-white/5 dark:ring-white/10">
								<p className="text-sm font-medium text-gray-950 dark:text-gray-50">
									{missed.includes("prices")
										? "What a customer must do to see a price"
										: "What a customer must do"}
								</p>
								<p className="mt-1 text-[0.9375rem] leading-relaxed text-gray-700 dark:text-gray-300">
									{advice}
								</p>
								<p className="mt-2 text-[0.8125rem] text-gray-500 dark:text-gray-400">
									Every extra step loses customers.
								</p>
							</div>
						) : null}
					</div>
				</Section>
			</div>

			{/* What the robot shopper could read */}
			<Section
				title="What it found"
				description="Facts the robot shopper could read on the live website."
			>
				{discoveredEntries.length > 0 ? (
					<dl
						className={cn(
							"-mt-1 divide-y border-y",
							RULE,
							"divide-stone-200 dark:divide-white/10",
						)}
					>
						{discoveredEntries.map(([key, value]) => (
							<div
								key={key}
								className="grid gap-1 py-3.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6"
							>
								<dt className="text-sm text-gray-500 dark:text-gray-400">
									{humanizeKey(key)}
								</dt>
								<dd className="min-w-0 text-sm leading-relaxed break-words text-gray-950 dark:text-gray-100">
									{typeof value === "string" &&
									/^https?:\/\/\S+$/.test(value) ? (
										<SourceLink
											url={value}
											label={shortUrl(value)}
											className={LINK}
										/>
									) : (
										formatValue(value)
									)}
								</dd>
							</div>
						))}
					</dl>
				) : (
					<p className="text-sm text-gray-500 dark:text-gray-400">
						The robot shopper did not record any facts.
					</p>
				)}
			</Section>

			{/* The fixes live on the fix kit page; one row points there. */}
			<section
				className={cn(
					PANEL,
					"flex flex-col items-start gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8",
				)}
			>
				<p className="text-[0.9375rem] leading-relaxed text-gray-950 dark:text-gray-100">
					{actions.length > 0
						? `${actions.length} ${actions.length === 1 ? "fix is" : "fixes are"} ready, most important first.`
						: "The fixes for this page are on the fix kit page."}
				</p>
				<Link
					href={withWorkspaceBase(basePath, "/fix-kit")}
					className={buttonClass("primary", "sm")}
				>
					See what to fix
				</Link>
			</section>
		</Page>
	);
}
