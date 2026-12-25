"use client";

import {
	EnginePanel,
	PANEL,
	Page,
	PageIntro,
	Provenance,
	Stat,
	StatRow,
	type Tone,
	Verdict,
	buttonClass,
} from "@/components/picked/primitives";
import { useWorkspaceMode } from "@/components/picked/workspace-mode";
import { useSafeSearchParams } from "@/lib/navigation/use-safe-search-params";
import type { StageCheckStatus } from "@/lib/picked/load-bundle";
import type {
	PickedBusiness,
	PickedPersona,
	PickedQuery,
} from "@/lib/picked/types";
import { toast } from "@picked/ui";
import { cn, getModelFavicon } from "@picked/utils";
import { ChevronDown, ChevronUp, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	CheckHistory,
	ResultsOverTime,
	type RunPoint,
	type ScheduleStatus,
	Switch,
	formatDay,
	formatDayTime,
	formatTime,
} from "./weekly-check";

type ProviderCard = {
	provider: string;
	displayName: string;
	status: {
		connected: boolean;
		connecting: boolean;
		error: string | null;
	};
};

type WahaState = {
	wahaUrl: string;
	session: string;
	sessionStatus: string;
	wahaError: string | null;
	recipientPhone: string;
	previewText: string;
	previewTextUrdu?: string;
	lastReceipt: {
		status?: number;
		recipient?: string;
		sentAt?: string;
	} | null;
};

type RunStatus = {
	running: boolean;
	stage: string | null;
	error: string | null;
	log: string[];
	stageChecks: StageCheckStatus[];
};

type AuditSummary = {
	generatedAt: string;
	aiVisibilityPct: number;
	recommendedCount: number;
	totalQueries: number;
};

/** The app resets focus outlines globally; every control here brings its own visible focus. */
const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-950 dark:focus-visible:outline-gray-100";
/** Text fields, as the dashboard spec draws them. */
const FIELD =
	"w-full rounded-lg bg-white px-3 text-sm text-gray-950 ring-1 ring-inset ring-stone-300 outline-none transition-shadow duration-150 placeholder:text-gray-400 hover:ring-stone-400 focus:ring-2 focus:ring-gray-950 dark:bg-white/5 dark:text-gray-100 dark:ring-white/15 dark:hover:ring-white/25 dark:focus:ring-gray-100";
const INPUT = cn(FIELD, "h-10");
const TEXTAREA = cn(FIELD, "py-2.5 leading-relaxed");
const FIELD_LABEL =
	"mb-1.5 block text-[13px] font-medium text-gray-700 dark:text-gray-300";
const ROW_LABEL = "block text-sm font-medium text-gray-950 dark:text-gray-50";
const TEXT_LINK = cn(
	"rounded-sm font-medium text-gray-700 underline decoration-stone-300 underline-offset-4 hover:text-gray-950 hover:decoration-gray-500 dark:text-gray-300 dark:decoration-gray-600 dark:hover:text-white",
	FOCUS,
);
const ICON_BUTTON = buttonClass(
	"ghost",
	"sm",
	"size-9 px-0 text-gray-500 sm:size-8",
);
const LANGUAGES = [
	["en", "English"],
	["ur", "Roman Urdu"],
] as const;

/** Same order as ENGINE_ORDER in components/picked/primitives.tsx. */
const ENGINE_DISPLAY_ORDER = ["chatgpt", "gemini", "perplexity"];
function engineRank(provider: string): number {
	const idx = ENGINE_DISPLAY_ORDER.indexOf(provider);
	return idx === -1 ? ENGINE_DISPLAY_ORDER.length : idx;
}

/** The pipeline's step labels (lib/picked/pipeline.ts) mapped to the stage rows they belong to. */
const STAGE_FOR_RUN_STEP: Record<string, string> = {
	"AI search discovery": "02_ai-discovery",
	"Web competitor investigation": "03_olostep-investigation",
	"Customer journey walkthrough": "04_customer-journey",
	"AI fix kit": "05_fix-kit",
	"Action plan generation": "05_action-plan-and-dashboard",
};

/** A settings panel: heading and one-line description, then rows split by hairlines, then an optional footer. */
function Panel({
	id,
	title,
	description,
	action,
	actionInline = false,
	footer,
	children,
}: {
	id: string;
	title: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	/** Keep the action beside the heading on phones (short things like a status pill). */
	actionInline?: boolean;
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section
			id={id}
			aria-labelledby={`${id}-title`}
			className={cn(PANEL, "scroll-mt-20")}
		>
			<header
				className={cn(
					"flex gap-4 px-5 pt-6 pb-5 sm:gap-6 sm:px-8 sm:pt-7 sm:pb-6",
					actionInline
						? "items-start justify-between"
						: "flex-col sm:flex-row sm:items-start sm:justify-between",
				)}
			>
				<div className="min-w-0 space-y-1">
					<h2
						id={`${id}-title`}
						className="font-display text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50"
					>
						{title}
					</h2>
					{description ? (
						<p className="max-w-[68ch] text-sm leading-relaxed text-pretty text-gray-500 dark:text-gray-400">
							{description}
						</p>
					) : null}
				</div>
				{action ? (
					<div className="flex shrink-0 items-center gap-2">{action}</div>
				) : null}
			</header>
			{children}
			{footer ? (
				<div className="flex flex-col gap-3 rounded-b-2xl border-t border-stone-200 bg-stone-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-8 dark:border-white/10 dark:bg-white/[0.03]">
					{footer}
				</div>
			) : null}
		</section>
	);
}

/** Rows inside a panel, split by hairlines. */
function Rows({
	children,
	as: Tag = "div",
}: { children: ReactNode; as?: "div" | "ul" | "ol" }) {
	return (
		<Tag className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10">
			{children}
		</Tag>
	);
}

/**
 * One setting: label and description on the left, the control on the right.
 * `inline` keeps a small control (a switch) beside the label on phones too; `end` stacks on phones and
 * right-aligns the control from md; `field` gives the control the whole right column (text fields).
 */
function Row({
	label,
	labelId,
	htmlFor,
	description,
	layout = "end",
	children,
}: {
	label: ReactNode;
	labelId?: string;
	htmlFor?: string;
	description?: ReactNode;
	layout?: "inline" | "end" | "field";
	children: ReactNode;
}) {
	return (
		<div
			className={cn(
				"px-5 py-5 sm:px-8",
				layout === "inline" && "flex items-center justify-between gap-6",
				layout === "end" &&
					"flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-10",
				layout === "field" &&
					"grid gap-x-10 gap-y-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
			)}
		>
			<div className="min-w-0 space-y-1">
				{htmlFor ? (
					<label id={labelId} htmlFor={htmlFor} className={ROW_LABEL}>
						{label}
					</label>
				) : (
					<p id={labelId} className={ROW_LABEL}>
						{label}
					</p>
				)}
				{description ? (
					<div className="max-w-[60ch] text-sm leading-relaxed text-pretty text-gray-500 dark:text-gray-400">
						{description}
					</div>
				) : null}
			</div>
			<div className={cn("min-w-0", layout !== "field" && "shrink-0")}>
				{children}
			</div>
		</div>
	);
}

function formatPhoneDisplay(raw?: string): string {
	if (!raw) return "";
	const digits = raw.replace(/@c\.us$/i, "").replace(/\D/g, "");
	if (!digits) return raw;
	return `+${digits}`;
}

/**
 * Parse WhatsApp inline formatting (*bold*, _italic_, ~strikethrough~, `code`)
 * safely into React nodes so raw asterisks/underscores are never exposed.
 */
function renderWhatsAppInline(line: string): ReactNode[] {
	const tokenRegex = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g;
	const parts: ReactNode[] = [];
	let lastIdx = 0;
	let match: RegExpExecArray | null = tokenRegex.exec(line);
	let key = 0;

	while (match !== null) {
		if (match.index > lastIdx) {
			parts.push(line.slice(lastIdx, match.index));
		}
		const token = match[0];
		const inner = token.slice(1, -1);
		if (token.startsWith("*")) {
			parts.push(
				<strong
					key={key++}
					className="font-semibold text-gray-950 dark:text-white"
				>
					{inner}
				</strong>,
			);
		} else if (token.startsWith("_")) {
			parts.push(
				<em key={key++} className="italic text-gray-600 dark:text-gray-300">
					{inner}
				</em>,
			);
		} else if (token.startsWith("~")) {
			parts.push(
				<del key={key++} className="line-through opacity-80">
					{inner}
				</del>,
			);
		} else if (token.startsWith("`")) {
			parts.push(
				<code
					key={key++}
					className="rounded bg-black/5 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10"
				>
					{inner}
				</code>,
			);
		}
		lastIdx = match.index + token.length;
		match = tokenRegex.exec(line);
	}

	if (lastIdx < line.length) {
		parts.push(line.slice(lastIdx));
	}
	return parts;
}

/** The WhatsApp report as the recipient sees it, drawn like the phone preview on the landing page. */
function ReportPreview({
	text,
	businessName,
	lang,
}: { text: string; businessName: string; lang: "en" | "ur" }) {
	const lines = text.split(/\r?\n/);

	return (
		<div className="overflow-hidden rounded-2xl ring-1 ring-stone-200 dark:ring-white/10">
			<div className="flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-neutral-900">
				<img src="/logo.png" alt="" className="size-8 shrink-0 rounded-full" />
				<div className="min-w-0">
					<p className="truncate text-sm leading-tight font-semibold text-gray-950 dark:text-gray-50">
						PICKED
					</p>
					<p className="truncate text-xs leading-tight text-gray-500 dark:text-gray-400">
						Report for {businessName}
					</p>
				</div>
			</div>
			<div className="bg-stone-100 px-3 py-4 sm:px-4 sm:py-5 dark:bg-white/5">
				<div
					lang={lang === "ur" ? "ur-Latn" : "en"}
					className="w-[94%] space-y-1 rounded-2xl rounded-tl-md bg-white px-3.5 py-3 text-[0.8125rem] leading-[1.55] break-words text-gray-950 ring-1 ring-stone-200/80 dark:bg-neutral-900 dark:text-gray-100 dark:ring-white/10"
				>
					{lines.map((line, i) => {
						if (!line.trim()) {
							return <div key={i} className="h-1.5" />;
						}
						const isBullet = line.trimStart().startsWith("•");
						return (
							<p
								key={i}
								className={isBullet ? "pl-1.5 leading-snug" : "leading-snug"}
							>
								{renderWhatsAppInline(line)}
							</p>
						);
					})}
				</div>
			</div>
		</div>
	);
}

/** English / Roman Urdu as a segmented control: a radio group with arrow-key support. */
function LanguageSwitch({
	value,
	onChange,
	labelledBy,
}: {
	value: "en" | "ur";
	onChange: (value: "en" | "ur") => void;
	labelledBy: string;
}) {
	return (
		<div
			role="radiogroup"
			aria-labelledby={labelledBy}
			className="inline-flex rounded-full bg-stone-100 p-1 dark:bg-white/10"
			onKeyDown={(e) => {
				const step =
					e.key === "ArrowRight" || e.key === "ArrowDown"
						? 1
						: e.key === "ArrowLeft" || e.key === "ArrowUp"
							? -1
							: 0;
				if (!step) return;
				e.preventDefault();
				const idx = LANGUAGES.findIndex(([v]) => v === value);
				const option =
					LANGUAGES[(idx + step + LANGUAGES.length) % LANGUAGES.length];
				if (!option) return;
				const next = option[0];
				onChange(next);
				e.currentTarget
					.querySelector<HTMLButtonElement>(`[data-value="${next}"]`)
					?.focus();
			}}
		>
			{LANGUAGES.map(([lang, label]) => (
				<button
					key={lang}
					type="button"
					role="radio"
					data-value={lang}
					tabIndex={value === lang ? 0 : -1}
					aria-checked={value === lang}
					onClick={() => onChange(lang)}
					className={cn(
						"h-9 rounded-full px-4 text-[13px] font-medium transition-colors duration-150 sm:h-8",
						FOCUS,
						value === lang
							? "bg-white text-gray-950 shadow-xs ring-1 ring-stone-200 dark:bg-neutral-800 dark:text-white dark:ring-white/10"
							: "text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100",
					)}
				>
					{label}
				</button>
			))}
		</div>
	);
}

const DEFAULT_ENGINE_CARDS: ProviderCard[] = [
	{
		provider: "chatgpt",
		displayName: "ChatGPT",
		status: { connected: false, connecting: false, error: null },
	},
	{
		provider: "perplexity",
		displayName: "Perplexity",
		status: { connected: false, connecting: false, error: null },
	},
	{
		provider: "gemini",
		displayName: "Gemini",
		status: { connected: false, connecting: false, error: null },
	},
];

export function MonitoringClient({
	initialBusiness,
	initialPersona,
	initialQueries,
	initialStageChecks,
	initialAuditSummary,
}: {
	initialBusiness: PickedBusiness;
	initialPersona: PickedPersona | null;
	initialQueries: PickedQuery[];
	initialStageChecks: StageCheckStatus[];
	initialAuditSummary: AuditSummary;
}) {
	const { isDemo } = useWorkspaceMode();
	const router = useRouter();
	const searchParams = useSafeSearchParams();
	const prefillName = searchParams.get("prefillName") ?? "";
	const prefillUrl = searchParams.get("prefillUrl") ?? "";
	const prefillCity = searchParams.get("prefillCity") ?? "";

	const isFreshUser = initialBusiness.id === "unconfigured";
	// Business & Intent Setup state
	const [name, setName] = useState(
		prefillName ||
			(isFreshUser
				? initialBusiness.name === "Your Business"
					? ""
					: initialBusiness.name
				: initialBusiness.name),
	);
	const [websiteUrl, setWebsiteUrl] = useState(
		prefillUrl || initialBusiness.websiteUrl,
	);
	const [category, setCategory] = useState(initialBusiness.category);
	const [neighborhood, setNeighborhood] = useState(
		prefillName ? "" : (initialBusiness.neighborhood ?? ""),
	);
	const [city, setCity] = useState(prefillCity || initialBusiness.city);
	const [competitorsText, setCompetitorsText] = useState(
		initialBusiness.competitors.join(", "),
	);
	const [personaName, setPersonaName] = useState(initialPersona?.name ?? "");
	const [personaObjective, setPersonaObjective] = useState(
		initialPersona?.objective ?? "",
	);
	const [queriesText, setQueriesText] = useState(
		initialQueries.map((q) => q.text).join("\n"),
	);
	const [savingSetup, setSavingSetup] = useState(false);
	const [generatingQueries, setGeneratingQueries] = useState(false);

	// AI Engine Connections & Pipeline Runner state
	const [providers, setProviders] = useState<ProviderCard[]>([]);
	const [connectingProvider, setConnectingProvider] = useState<string | null>(
		null,
	);
	const [selectedEngines, setSelectedEngines] = useState<string[]>([
		"chatgpt",
		"perplexity",
		"gemini",
	]);
	const [runStatus, setRunStatus] = useState<RunStatus>({
		running: false,
		stage: null,
		error: null,
		log: [],
		stageChecks: initialStageChecks,
	});
	const [showRunLog, setShowRunLog] = useState(false);
	const wasRunningRef = useRef(false);

	// WAHA WhatsApp Alerts state
	const [waha, setWaha] = useState<WahaState | null>(null);
	const [recipientPhone, setRecipientPhone] = useState("");
	const [qrTick, setQrTick] = useState(0);
	const [wahaBusy, setWahaBusy] = useState(false);
	const [alertLanguage, setAlertLanguage] = useState<"en" | "ur">("en");

	const loadProviders = useCallback(async () => {
		try {
			const res = await fetch("/api/providers", { cache: "no-store" });
			if (!res.ok) return;
			const data = (await res.json()) as { cards?: ProviderCard[] };
			if (Array.isArray(data.cards)) {
				const filtered = data.cards.filter((c) =>
					["chatgpt", "perplexity", "gemini"].includes(c.provider),
				);
				setProviders(filtered);
				setSelectedEngines((prev) => {
					const next = new Set(prev);
					for (const card of filtered) {
						if (card.status.connected) next.add(card.provider);
					}
					return Array.from(next);
				});
			}
		} catch {}
	}, []);

	const loadRunStatus = useCallback(async () => {
		try {
			const res = await fetch("/api/picked/run", { cache: "no-store" });
			if (!res.ok) return;
			const data = (await res.json()) as RunStatus;
			setRunStatus(data);
		} catch {}
	}, []);

	const loadWaha = useCallback(async () => {
		try {
			const res = await fetch("/api/picked/waha", { cache: "no-store" });
			if (!res.ok) return;
			const data = (await res.json()) as WahaState;
			setWaha(data);
			setRecipientPhone((prev) => prev || data.recipientPhone || "");
		} catch {}
	}, []);

	useEffect(() => {
		void loadProviders();
		void loadRunStatus();
		void loadWaha();
	}, [loadProviders, loadRunStatus, loadWaha]);

	useEffect(() => {
		if (wasRunningRef.current && !runStatus.running && !runStatus.error) {
			toast.success("Fresh AI visibility audit is ready.");
			router.refresh();
			void loadWaha();
		}
		wasRunningRef.current = runStatus.running;
	}, [runStatus.running, runStatus.error, router, loadWaha]);

	useEffect(() => {
		if (!runStatus.running && !connectingProvider) return;
		const timer = setInterval(() => {
			void loadRunStatus();
			void loadProviders();
		}, 3000);
		return () => clearInterval(timer);
	}, [runStatus.running, connectingProvider, loadRunStatus, loadProviders]);

	useEffect(() => {
		if (
			waha?.sessionStatus !== "SCAN_QR_CODE" &&
			waha?.sessionStatus !== "STARTING"
		) {
			return;
		}
		const timer = setInterval(() => {
			void loadWaha();
			setQrTick((t) => t + 1);
		}, 4000);
		return () => clearInterval(timer);
	}, [waha?.sessionStatus, loadWaha]);

	const handleSaveSetup = async () => {
		setSavingSetup(true);
		try {
			const queries = queriesText
				.split(/\r?\n/)
				.map((line) => line.trim())
				.filter(Boolean)
				.map((text, idx) => ({
					id: `q-0${idx + 1}`,
					text,
					category: initialQueries[idx]?.category ?? "recommendation",
				}));

			const res = await fetch("/api/picked/setup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "save",
					business: {
						name,
						websiteUrl,
						category,
						neighborhood,
						city,
						competitors: competitorsText
							.split(",")
							.map((c) => c.trim())
							.filter(Boolean),
					},
					persona: {
						name: personaName,
						objective: personaObjective,
						constraints: [city, neighborhood].filter(Boolean),
					},
					queries,
				}),
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) throw new Error(data.error || "Failed to save setup");
			toast.success("Business profile and customer queries saved.");
			await loadRunStatus();
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Failed to save setup");
		} finally {
			setSavingSetup(false);
		}
	};

	const handleAutoGenerateQueries = async () => {
		setGeneratingQueries(true);
		try {
			const res = await fetch("/api/picked/setup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "generateQueries",
					business: {
						name,
						websiteUrl,
						category,
						neighborhood,
						city,
						competitors: competitorsText
							.split(",")
							.map((c) => c.trim())
							.filter(Boolean),
					},
				}),
			});
			const data = (await res.json()) as {
				queries?: Array<{ text: string }>;
				error?: string;
			};
			if (!res.ok) throw new Error(data.error || "Query generation failed");
			if (data.queries?.length) {
				setQueriesText(data.queries.map((q) => q.text).join("\n"));
				toast.success(
					`Generated ${data.queries.length} local customer queries.`,
				);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Generation failed");
		} finally {
			setGeneratingQueries(false);
		}
	};

	const handleConnectProvider = async (provider: string) => {
		setConnectingProvider(provider);
		try {
			const res = await fetch("/api/providers", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ provider, action: "connect" }),
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) throw new Error(data.error || "Could not launch sign-in");
			toast.success(
				`Opened ${provider} browser sign-in. Complete login, then close that window to save your session.`,
			);
			await loadProviders();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Connection failed");
		} finally {
			setConnectingProvider(null);
		}
	};

	const handleRunPipeline = async () => {
		try {
			const res = await fetch("/api/picked/run", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					providers: selectedEngines,
					refreshDiscovery: true,
					refreshOlostep: true,
					refreshJourney: true,
				}),
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) throw new Error(data.error || "Failed to start audit");
			toast.success("Fresh audit started in the background.");
			await loadRunStatus();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Could not start audit");
		}
	};

	const handleWahaAction = async (action: "start" | "logout" | "send") => {
		setWahaBusy(true);
		try {
			const res = await fetch("/api/picked/waha", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action,
					recipientPhone,
					language: alertLanguage,
				}),
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) throw new Error(data.error || "WhatsApp action failed");
			if (action === "start") {
				toast.success("WhatsApp session active — scan QR code to pair.");
				setQrTick((t) => t + 1);
			} else if (action === "send") {
				toast.success("WhatsApp visibility alert sent.");
			} else {
				toast.success("WhatsApp device disconnected.");
			}
			await loadWaha();
			await loadRunStatus();
		} catch (err) {
			toast.error(
				err instanceof Error ? err.message : "WhatsApp action failed",
			);
		} finally {
			setWahaBusy(false);
		}
	};

	const toggleEngine = (engine: string) => {
		setSelectedEngines((prev) =>
			prev.includes(engine)
				? prev.filter((e) => e !== engine)
				: [...prev, engine],
		);
	};

	// Weekly check (GET/POST /api/picked/schedule). Turning it on never starts a run right away.
	const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(
		null,
	);
	const [scheduleBusy, setScheduleBusy] = useState(false);
	const languageSyncedRef = useRef(false);

	const loadSchedule = useCallback(async () => {
		try {
			const res = await fetch("/api/picked/schedule", { cache: "no-store" });
			if (!res.ok) return;
			const data = (await res.json()) as ScheduleStatus;
			setScheduleStatus(data);
			// Show the language the weekly report is set to, unless the owner already picked one here.
			if (!languageSyncedRef.current) {
				languageSyncedRef.current = true;
				if (
					data.schedule.language === "en" ||
					data.schedule.language === "ur"
				) {
					setAlertLanguage(data.schedule.language);
				}
			}
		} catch {}
	}, []);

	// Load on mount, and again whenever a run finishes: a finished run adds a history point.
	useEffect(() => {
		if (!runStatus.running) void loadSchedule();
	}, [runStatus.running, loadSchedule]);

	const saveSchedule = async (patch: {
		enabled?: boolean;
		language?: "en" | "ur";
	}) => {
		const res = await fetch("/api/picked/schedule", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(patch),
		});
		const data = (await res.json()) as ScheduleStatus & { error?: string };
		if (!res.ok)
			throw new Error(data.error || "Could not update the weekly check");
		setScheduleStatus(data);
	};

	const handleToggleWeekly = async () => {
		// Ignore repeat presses while saving; the switch stays enabled so it keeps keyboard focus.
		if (!scheduleStatus || scheduleBusy) return;
		const enabled = !scheduleStatus.schedule.enabled;
		setScheduleBusy(true);
		try {
			await saveSchedule({ enabled, language: alertLanguage });
			toast.success(enabled ? "Weekly check is on." : "Weekly check is off.");
		} catch (err) {
			toast.error(
				err instanceof Error
					? err.message
					: "Could not update the weekly check",
			);
		} finally {
			setScheduleBusy(false);
		}
	};

	/** The language choice sets the preview and the weekly report's language. */
	const chooseLanguage = (value: "en" | "ur") => {
		setAlertLanguage(value);
		languageSyncedRef.current = true;
		if (scheduleStatus?.schedule.language === value) return;
		void saveSchedule({ language: value }).catch(() => {
			toast.error("Could not save the report language.");
		});
	};

	const engineList = [
		...(providers.length > 0 ? providers : DEFAULT_ENGINE_CARDS),
	].sort((a, b) => engineRank(a.provider) - engineRank(b.provider));
	const visibleChecks = runStatus.stageChecks.filter(
		(s) => s.stage !== "06_monitoring-and-alerts",
	);
	const runningStage =
		runStatus.running && runStatus.stage
			? STAGE_FOR_RUN_STEP[runStatus.stage]
			: undefined;
	const doneCount = visibleChecks.filter((s) => s.passed).length;

	const hasAudit = initialAuditSummary.totalQueries > 0;
	const businessName = name || initialBusiness.name;
	const summary = hasAudit
		? `On the last check, AI picked ${initialBusiness.name} in ${initialAuditSummary.recommendedCount} of ${initialAuditSummary.totalQueries} answers (${initialAuditSummary.aiVisibilityPct}%). Change what PICKED checks, run it again, or have it check every week.`
		: "Add your business and the questions customers ask, then run your first check.";
	const weeklyOn = scheduleStatus?.schedule.enabled ?? false;
	const everyDays = scheduleStatus?.schedule.everyDays ?? 7;
	const nextRunAt = weeklyOn
		? (scheduleStatus?.schedule.nextRunAt ?? null)
		: null;
	const languageName = alertLanguage === "ur" ? "Roman Urdu" : "English";
	const history: RunPoint[] = !hasAudit
		? []
		: (scheduleStatus?.history ??
			(initialAuditSummary.generatedAt
				? [
						{
							at: initialAuditSummary.generatedAt,
							recommendedCount: initialAuditSummary.recommendedCount,
							totalQueries: initialAuditSummary.totalQueries,
						},
					]
				: []));
	const hasHistory = history.some(
		(run) => run.totalQueries > 0 && !Number.isNaN(Date.parse(run.at)),
	);
	const latestRun = [...history]
		.filter((run) => run.totalQueries > 0 && !Number.isNaN(Date.parse(run.at)))
		.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
	const rival = latestRun?.topRival ?? null;
	const selectedEngineNames = engineList
		.filter((card) => selectedEngines.includes(card.provider))
		.map((card) => card.displayName);
	const sessionStatus = waha?.sessionStatus;
	const paired = sessionStatus === "WORKING";
	const pairing: { tone: Tone; label: string; text: string } = paired
		? { tone: "good", label: "Paired", text: "Ready to send the report." }
		: sessionStatus === "SCAN_QR_CODE"
			? {
					tone: "warn",
					label: "Scan the QR code",
					text: "Scan the code below with the phone that sends the report.",
				}
			: sessionStatus === "STARTING"
				? { tone: "neutral", label: "Starting", text: "Preparing the QR code." }
				: {
						tone: "neutral",
						label: "Not paired",
						text: "Pair the WhatsApp account that sends the report.",
					};

	return (
		<Page>
			<PageIntro
				eyebrow={
					isDemo
						? "SMASH demo · Read-only monitoring"
						: "Pipeline control & WhatsApp alerts"
				}
				title="Setup & monitoring"
				summary={summary}
			/>
			{isDemo ? (
				<EnginePanel
					eyebrow="Read-only SMASH demo"
					title="Configure your own business in a private workspace"
					description="Running new checks, editing questions and pairing WhatsApp are turned off in the public SMASH demo. Create a free account to set up your own audit."
					action={
						<Link
							href="/signup"
							className={buttonClass(
								"secondary",
								"sm",
								"bg-white text-gray-950 hover:bg-stone-100",
							)}
						>
							Audit your business
						</Link>
					}
				/>
			) : null}

			{/* Results: the numbers, the trend and every check so far */}
			<Panel
				id="results"
				title="Results over time"
				description={
					hasAudit && initialAuditSummary.generatedAt
						? `How often AI picks ${initialBusiness.name}, check by check${rival ? ", next to the rival AI picks most" : ""}.`
						: "No checks yet. Save your business below, then run your first check."
				}
				footer={
					<Provenance>
						Answers come from ChatGPT, Gemini and Perplexity. PICKED reads the
						pages they cite and tests your website like a customer.
					</Provenance>
				}
			>
				<div className="px-5 pb-6 sm:px-8 sm:pb-8">
					<StatRow className="[&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
						<Stat
							label={`AI picked ${initialBusiness.name}`}
							value={
								hasAudit
									? `${initialAuditSummary.recommendedCount} of ${initialAuditSummary.totalQueries}`
									: "None yet"
							}
							hint={
								hasAudit
									? `${initialAuditSummary.aiVisibilityPct}% of AI answers`
									: "Run your first check"
							}
							tone="neutral"
						/>
						<Stat
							label={rival ? `AI picked ${rival.name}` : "Most picked rival"}
							value={
								rival && latestRun
									? `${rival.recommendedCount} of ${latestRun.totalQueries}`
									: scheduleStatus
										? "None"
										: "—"
							}
							hint={
								rival
									? "Your most picked rival"
									: scheduleStatus
										? "Shown after a check"
										: "Loading"
							}
						/>
						<Stat
							label="Next weekly check"
							value={
								!scheduleStatus ? "—" : nextRunAt ? formatDay(nextRunAt) : "Off"
							}
							hint={
								!scheduleStatus
									? "Loading"
									: nextRunAt
										? `${formatTime(nextRunAt)}, report in ${languageName}`
										: "Turn it on under Weekly check"
							}
						/>
					</StatRow>
				</div>
				<div
					className={cn(
						"grid border-t border-stone-200 dark:border-white/10",
						hasHistory && "lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]",
					)}
				>
					<div className="min-w-0 px-5 py-6 sm:px-8 sm:py-7">
						<ResultsOverTime
							businessName={initialBusiness.name}
							history={history}
							nextRunAt={nextRunAt}
						/>
					</div>
					{hasHistory ? (
						<div className="min-w-0 border-t border-stone-200 px-5 py-6 sm:px-8 sm:py-7 lg:border-t-0 lg:border-l dark:border-white/10">
							<CheckHistory
								businessName={initialBusiness.name}
								history={history}
							/>
						</div>
					) : null}
				</div>
			</Panel>

			{/* The steps of a check, in order, and the button that runs them */}
			<Panel
				id="last-check"
				title="Last check"
				description={
					runStatus.running
						? `Running now${runStatus.stage && runStatus.stage !== "pipeline" ? `: ${runStatus.stage}` : ""}. This page updates as each step finishes.`
						: `Each check runs these steps in order. ${doneCount === visibleChecks.length ? `All ${doneCount}` : `${doneCount} of ${visibleChecks.length}`} finished on the last check${initialAuditSummary.generatedAt ? `, ${formatDayTime(initialAuditSummary.generatedAt)}` : ""}.`
				}
				action={
					<button
						type="button"
						onClick={() => void handleRunPipeline()}
						disabled={isDemo || runStatus.running}
						className={buttonClass("primary")}
					>
						{runStatus.running ? (
							<>
								<Loader2
									className="animate-spin motion-reduce:animate-none"
									aria-hidden
								/>
								Running
							</>
						) : (
							<>
								<RefreshCw aria-hidden strokeWidth={1.75} />
								Run fresh check
							</>
						)}
					</button>
				}
				footer={
					<>
						<p className="text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
							Each check asks{" "}
							{selectedEngineNames.length > 0
								? selectedEngineNames.join(", ")
								: "no AI assistants yet"}{" "}
							(
							<a href="#ai-assistants" className={TEXT_LINK}>
								change
							</a>
							) and uses fresh Olostep data, about 110 credits.
						</p>
						{runStatus.log.length > 0 ? (
							<button
								type="button"
								onClick={() => setShowRunLog((v) => !v)}
								aria-expanded={showRunLog}
								aria-controls="run-log"
								className={buttonClass(
									"ghost",
									"sm",
									"-ml-3.5 self-start sm:ml-0 sm:-mr-3.5 sm:self-auto",
								)}
							>
								{showRunLog ? "Hide run log" : "View run log"}
								{showRunLog ? (
									<ChevronUp aria-hidden />
								) : (
									<ChevronDown aria-hidden />
								)}
							</button>
						) : null}
					</>
				}
			>
				<Rows as="ol">
					{visibleChecks.map((item, index) => {
						const running = runningStage === item.stage;
						return (
							<li
								key={item.stage}
								className="flex min-h-14 items-start gap-4 px-5 py-3.5 sm:items-center sm:px-8"
							>
								<span
									aria-hidden
									className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-medium text-gray-600 tabular-nums sm:mt-0 dark:bg-white/10 dark:text-gray-300"
								>
									{index + 1}
								</span>
								<div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
									<p className="text-sm font-medium text-gray-950 sm:w-52 sm:shrink-0 dark:text-gray-50">
										{item.label}
									</p>
									<p className="mt-0.5 text-sm text-gray-500 tabular-nums sm:mt-0 dark:text-gray-400">
										{item.summary}
									</p>
								</div>
								<Verdict
									tone={running ? "neutral" : item.passed ? "good" : "neutral"}
								>
									{running ? "Running" : item.passed ? "Done" : "Not done"}
								</Verdict>
							</li>
						);
					})}
				</Rows>

				{runStatus.error ? (
					<div className="border-t border-stone-200 px-5 py-4 sm:px-8 dark:border-white/10">
						<p
							role="alert"
							className="rounded-xl bg-rose-50 px-4 py-3 text-sm leading-relaxed text-rose-800 ring-1 ring-rose-600/15 ring-inset dark:bg-rose-500/10 dark:text-rose-200"
						>
							{runStatus.error}
						</p>
					</div>
				) : null}

				{showRunLog && runStatus.log.length > 0 ? (
					<div className="border-t border-stone-200 px-5 py-4 sm:px-8 dark:border-white/10">
						<pre
							id="run-log"
							className="max-h-56 overflow-auto rounded-xl bg-stone-50 p-4 font-mono text-[11px] leading-relaxed text-gray-700 ring-1 ring-stone-200/70 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10"
						>
							{runStatus.log.join("\n")}
						</pre>
					</div>
				) : null}
			</Panel>

			{/* Weekly check: schedule, report language, WhatsApp pairing, recipient, preview and send */}
			<Panel
				id="weekly-check"
				title="Weekly check"
				description={`PICKED checks again every ${everyDays} days and sends you the results on WhatsApp.`}
				action={
					scheduleStatus ? (
						<Verdict tone={weeklyOn ? "good" : "neutral"}>
							{weeklyOn ? "On" : "Off"}
						</Verdict>
					) : null
				}
				actionInline
				footer={
					<>
						<p className="text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
							{waha?.lastReceipt?.sentAt ? (
								<>
									Last report sent to{" "}
									{formatPhoneDisplay(waha.lastReceipt.recipient)} on{" "}
									{formatDayTime(waha.lastReceipt.sentAt)}.
								</>
							) : paired ? (
								"Send the report now to check it arrives."
							) : (
								"Pair a WhatsApp account to send the report."
							)}
						</p>
						<button
							type="button"
							className={buttonClass(
								"primary",
								"md",
								"self-start sm:self-auto",
							)}
							disabled={
								isDemo ||
								wahaBusy ||
								!recipientPhone.trim() ||
								waha?.sessionStatus !== "WORKING"
							}
							onClick={() => void handleWahaAction("send")}
						>
							{wahaBusy ? (
								<Loader2
									className="animate-spin motion-reduce:animate-none"
									aria-hidden
								/>
							) : null}
							Send report now
						</button>
					</>
				}
			>
				<Rows>
					<Row
						layout="inline"
						label="Check every week"
						labelId="weekly-switch-label"
						description={
							weeklyOn && nextRunAt
								? `Next check ${formatDayTime(nextRunAt)}. Runs while PICKED is running.`
								: `The first check runs ${everyDays} days after you turn it on, while PICKED is running.`
						}
					>
						<Switch
							checked={weeklyOn}
							disabled={isDemo || !scheduleStatus}
							busy={scheduleBusy}
							onToggle={() => void handleToggleWeekly()}
							labelledBy="weekly-switch-label"
						/>
					</Row>

					<Row
						label="Report language"
						labelId="report-language-label"
						description="For the weekly report and the preview below."
					>
						<LanguageSwitch
							value={alertLanguage}
							onChange={chooseLanguage}
							labelledBy="report-language-label"
						/>
					</Row>

					<div>
						<Row label="WhatsApp account" description={pairing.text}>
							<div className="flex flex-wrap items-center gap-2">
								<Verdict tone={pairing.tone}>{pairing.label}</Verdict>
								{paired ? (
									<button
										type="button"
										disabled={isDemo || wahaBusy}
										onClick={() => void handleWahaAction("logout")}
										className={buttonClass("ghost", "sm")}
									>
										Disconnect
									</button>
								) : (
									<button
										type="button"
										disabled={isDemo || wahaBusy}
										onClick={() => void handleWahaAction("start")}
										className={buttonClass("secondary", "sm")}
									>
										Pair WhatsApp
									</button>
								)}
								<button
									type="button"
									onClick={() => {
										void loadWaha();
										setQrTick((t) => t + 1);
									}}
									aria-label="Refresh WhatsApp status"
									title="Refresh WhatsApp status"
									className={ICON_BUTTON}
								>
									<RefreshCw aria-hidden strokeWidth={1.75} />
								</button>
							</div>
						</Row>

						{sessionStatus === "STARTING" ? (
							<div className="px-5 pb-5 sm:px-8">
								<p className="flex items-center gap-2 rounded-xl bg-stone-50 px-4 py-3 text-sm text-gray-600 ring-1 ring-stone-200/70 ring-inset dark:bg-white/5 dark:text-gray-400 dark:ring-white/10">
									<Loader2
										className="size-4 shrink-0 animate-spin text-gray-400 motion-reduce:animate-none"
										aria-hidden
									/>
									Preparing the QR code. It appears here in a few seconds.
								</p>
							</div>
						) : null}

						{sessionStatus === "SCAN_QR_CODE" ? (
							<div className="px-5 pb-6 sm:px-8">
								<div className="flex flex-col items-center gap-5 rounded-xl bg-stone-50 p-5 ring-1 ring-stone-200/70 ring-inset sm:flex-row sm:p-6 dark:bg-white/5 dark:ring-white/10">
									<img
										src={`/api/picked/waha?qr=1&t=${qrTick}`}
										alt="WhatsApp pairing QR code"
										className="size-44 shrink-0 rounded-lg bg-white object-contain p-2 ring-1 ring-stone-200"
									/>
									<div className="space-y-1.5 text-center sm:text-left">
										<p className="text-sm font-medium text-gray-950 dark:text-gray-50">
											Scan with WhatsApp
										</p>
										<p className="max-w-[44ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
											In WhatsApp, open Linked devices and tap Link a device.
											The code refreshes every few seconds.
										</p>
									</div>
								</div>
							</div>
						) : null}
					</div>

					<Row
						label="Recipient number"
						htmlFor="wa-phone"
						description="With the country code and without +, for example 923001234567."
					>
						<input
							id="wa-phone"
							inputMode="tel"
							placeholder="923001234567"
							value={recipientPhone}
							onChange={(e) => setRecipientPhone(e.target.value)}
							className={cn(INPUT, "tabular-nums md:w-64")}
						/>
					</Row>

					<Row
						layout="field"
						label="Report preview"
						description={`What the recipient gets after each check, in ${languageName}.`}
					>
						{waha?.previewText ? (
							<div className="w-full md:ml-auto md:max-w-md">
								<ReportPreview
									text={
										!hasAudit
											? alertLanguage === "ur"
												? `*PICKED AI report: ${name || "Your Business"}*\n\nPehla audit chalayein taake aapke business ki AI recommendations, competitors, aur fixes yahan tayyar hon.`
												: `*PICKED AI report: ${name || "Your Business"}*\n\nRun your first audit to generate your weekly AI recommendation summary, top rival alert, and priority fix.`
											: alertLanguage === "ur" && waha.previewTextUrdu
												? waha.previewTextUrdu
												: waha.previewText
									}
									businessName={businessName}
									lang={
										alertLanguage === "ur" && waha.previewTextUrdu ? "ur" : "en"
									}
								/>
							</div>
						) : (
							<p className="flex min-h-32 items-center justify-center rounded-xl bg-stone-50 px-6 py-8 text-center text-sm text-gray-500 ring-1 ring-stone-200/70 ring-inset dark:bg-white/5 dark:text-gray-400 dark:ring-white/10">
								Run a check first to preview the report.
							</p>
						)}
					</Row>
				</Rows>
			</Panel>

			{/* Business setup: profile, rivals, website walkthrough, customer questions */}
			<Panel
				id="business-setup"
				title="Business setup"
				description="What PICKED checks: your business, your local competitors, the customer it plays on your website and the questions it asks AI."
				footer={
					<>
						<p className="text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
							Changes apply from the next check.
						</p>
						<button
							type="button"
							onClick={() => void handleSaveSetup()}
							disabled={isDemo || savingSetup}
							className={buttonClass(
								"primary",
								"md",
								"self-start sm:self-auto",
							)}
						>
							{savingSetup ? (
								<Loader2
									className="animate-spin motion-reduce:animate-none"
									aria-hidden
								/>
							) : null}
							Save changes
						</button>
					</>
				}
			>
				{prefillName ? (
					<p className="mx-5 mb-1 rounded-xl bg-stone-50 px-4 py-3 text-sm leading-relaxed text-gray-700 ring-1 ring-stone-200 ring-inset sm:mx-8 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10">
						The details for{" "}
						<strong className="font-medium text-gray-950 dark:text-gray-50">
							{prefillName}
						</strong>{" "}
						are filled in below. Check the questions, press Save changes, then
						Run fresh check.
					</p>
				) : null}
				<Rows>
					<Row
						layout="field"
						label="Business"
						description="How PICKED names and finds your business."
					>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div>
								<label htmlFor="biz-name" className={FIELD_LABEL}>
									Business name
								</label>
								<input
									id="biz-name"
									value={name}
									onChange={(e) => setName(e.target.value)}
									className={INPUT}
								/>
							</div>
							<div>
								<label htmlFor="biz-url" className={FIELD_LABEL}>
									Website
								</label>
								<input
									id="biz-url"
									type="url"
									value={websiteUrl}
									onChange={(e) => setWebsiteUrl(e.target.value)}
									className={INPUT}
								/>
							</div>
							<div className="sm:col-span-2">
								<label htmlFor="biz-cat" className={FIELD_LABEL}>
									Category
								</label>
								<input
									id="biz-cat"
									value={category}
									onChange={(e) => setCategory(e.target.value)}
									className={INPUT}
								/>
							</div>
							<div>
								<label htmlFor="biz-area" className={FIELD_LABEL}>
									Neighborhood
								</label>
								<input
									id="biz-area"
									value={neighborhood}
									onChange={(e) => setNeighborhood(e.target.value)}
									className={INPUT}
								/>
							</div>
							<div>
								<label htmlFor="biz-city" className={FIELD_LABEL}>
									City
								</label>
								<input
									id="biz-city"
									value={city}
									onChange={(e) => setCity(e.target.value)}
									className={INPUT}
								/>
							</div>
						</div>
					</Row>

					<Row
						layout="field"
						label="Local competitors"
						htmlFor="biz-comps"
						description="The places customers compare you with. Separate names with commas."
					>
						<input
							id="biz-comps"
							value={competitorsText}
							onChange={(e) => setCompetitorsText(e.target.value)}
							className={INPUT}
						/>
					</Row>

					<Row
						layout="field"
						label="Website walkthrough"
						description="The customer PICKED plays when it tests your website."
					>
						<div className="space-y-4">
							<div>
								<label htmlFor="persona-name" className={FIELD_LABEL}>
									Customer
								</label>
								<input
									id="persona-name"
									placeholder="For example, budget-conscious local diner"
									value={personaName}
									onChange={(e) => setPersonaName(e.target.value)}
									className={INPUT}
								/>
							</div>
							<div>
								<label htmlFor="persona-obj" className={FIELD_LABEL}>
									Their goal on your website
								</label>
								<textarea
									id="persona-obj"
									rows={2}
									placeholder="Find menu prices and how to order"
									value={personaObjective}
									onChange={(e) => setPersonaObjective(e.target.value)}
									className={cn(
										TEXTAREA,
										"field-sizing-content min-h-20 resize-none",
									)}
								/>
							</div>
						</div>
					</Row>

					<Row
						layout="field"
						label="Customer questions"
						htmlFor="biz-queries"
						description={
							<>
								<span className="block">
									One per line. PICKED asks every AI assistant each question.
								</span>
								<button
									type="button"
									onClick={() => void handleAutoGenerateQueries()}
									disabled={generatingQueries}
									className={buttonClass("secondary", "sm", "mt-3")}
								>
									{generatingQueries ? (
										<Loader2
											className="animate-spin motion-reduce:animate-none"
											aria-hidden
										/>
									) : null}
									Write questions for me
								</button>
							</>
						}
					>
						<textarea
							id="biz-queries"
							rows={9}
							value={queriesText}
							onChange={(e) => setQueriesText(e.target.value)}
							className={cn(TEXTAREA, "field-sizing-content min-h-56 resize-y")}
						/>
					</Row>
				</Rows>
			</Panel>

			{/* AI assistants each check asks, and their sign-ins */}
			<Panel
				id="ai-assistants"
				title="AI assistants"
				description="ChatGPT and Gemini work in guest mode, so signing in is optional. Sign in to Perplexity to get past its guest limit. Switched-on assistants are asked on the next check."
				action={
					<button
						type="button"
						onClick={() => void loadProviders()}
						aria-label="Refresh sign-in status"
						title="Refresh sign-in status"
						className={ICON_BUTTON}
					>
						<RefreshCw aria-hidden strokeWidth={1.75} />
					</button>
				}
				actionInline
			>
				<Rows as="ul">
					{engineList.map((card) => {
						const isPerplexity = card.provider === "perplexity";
						const checked = selectedEngines.includes(card.provider);
						const status: { tone: Tone; label: string; text: string } = card
							.status.connected
							? {
									tone: "good",
									label: "Signed in",
									text: "Asks with your signed-in account.",
								}
							: isPerplexity
								? {
										tone: "warn",
										label: "Guest limit",
										text: "Guest mode has a limit. Signing in is recommended.",
									}
								: {
										tone: "neutral",
										label: "Guest mode",
										text: "Works without signing in.",
									};
						return (
							<li
								key={card.provider}
								className="flex items-center gap-3 px-5 py-4 sm:gap-4 sm:px-8"
							>
								<img
									src={getModelFavicon(card.provider)}
									alt=""
									className="size-5 shrink-0 rounded"
								/>
								<div className="min-w-0 flex-1">
									<p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
										<span
											id={`engine-${card.provider}`}
											className="text-sm font-medium text-gray-950 dark:text-gray-50"
										>
											{card.displayName}
										</span>
										<Verdict tone={status.tone}>{status.label}</Verdict>
									</p>
									<p className="mt-0.5 hidden text-[13px] text-gray-500 sm:block dark:text-gray-400">
										{status.text}
									</p>
								</div>
								<button
									type="button"
									disabled={connectingProvider === card.provider}
									onClick={() => void handleConnectProvider(card.provider)}
									className={buttonClass("secondary", "sm")}
									aria-label={`${card.status.connected ? "Sign in again to" : "Sign in to"} ${card.displayName}`}
								>
									{connectingProvider === card.provider ? (
										<Loader2
											className="animate-spin motion-reduce:animate-none"
											aria-hidden
										/>
									) : card.status.connected ? (
										"Sign in again"
									) : (
										"Sign in"
									)}
								</button>
								<Switch
									checked={checked}
									onToggle={() => toggleEngine(card.provider)}
									ariaLabel={`Ask ${card.displayName} on the next check`}
								/>
							</li>
						);
					})}
				</Rows>
			</Panel>
		</Page>
	);
}
