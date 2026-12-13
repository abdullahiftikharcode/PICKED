"use client";

import type { StageCheckStatus } from "@/lib/picked/load-bundle";
import type {
	PickedBusiness,
	PickedPersona,
	PickedQuery,
} from "@/lib/picked/types";
import {
	EnginePanel,
	Page,
	PageIntro,
	Provenance,
	Section,
	Stat,
	type Tone,
	Verdict,
} from "@/components/picked/primitives";
import { useWorkspaceMode } from "@/components/picked/workspace-mode";
import Link from "next/link";
import {
	Button,
	Checkbox,
	Input,
	Label,
	Textarea,
	toast,
} from "@picked/ui";
import { cn, getModelFavicon } from "@picked/utils";
import {
	Check,
	CheckCheck,
	ChevronDown,
	ChevronUp,
	Loader2,
	RefreshCw,
} from "lucide-react";
import { useSafeSearchParams } from "@/lib/navigation/use-safe-search-params";
import { useRouter } from "next/navigation";
import {
	ResultsOverTime,
	type RunPoint,
	type ScheduleStatus,
	WeeklySwitch,
	formatDayTime,
} from "./weekly-check";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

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
	"focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";
/**
 * Base buttons and fields carry soft shadows and a pill radius; this page keeps surfaces flat,
 * gives controls `rounded-md`, and keeps tap targets at 36 px on mobile (32 px from `sm`).
 */
const QUIET_BUTTON = cn(
	"h-9 rounded-md shadow-none hover:shadow-none dark:shadow-none dark:hover:shadow-none",
	FOCUS,
);
const OUTLINE_BUTTON = cn(
	QUIET_BUTTON,
	"border-gray-200 hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5",
);
const GHOST_BUTTON = cn(QUIET_BUTTON, "bg-transparent dark:bg-transparent");
const ICON_BUTTON = cn(GHOST_BUTTON, "size-9 px-0 sm:size-8");
const FIELD = cn(
	"rounded-md border-gray-200 shadow-none hover:border-gray-300 hover:shadow-none dark:border-white/10 dark:shadow-none dark:hover:border-white/20 dark:hover:shadow-none",
	"focus-visible:border-gray-900 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-0 focus-visible:outline-gray-900/10 dark:focus-visible:border-gray-100 dark:focus-visible:outline-white/15",
);
const INPUT = cn(FIELD, "h-9");
const LINK = cn("rounded-sm", FOCUS);
const LANGUAGES = [
	["en", "English"],
	["ur", "Roman Urdu"],
] as const;
const LABEL = "text-[13px] font-medium text-gray-700 dark:text-gray-300";

/** Same order as ENGINE_ORDER in components/picked/primitives.tsx. */
const ENGINE_DISPLAY_ORDER = ["chatgpt", "gemini", "perplexity"];
function engineRank(provider: string): number {
	const idx = ENGINE_DISPLAY_ORDER.indexOf(provider);
	return idx === -1 ? ENGINE_DISPLAY_ORDER.length : idx;
}


/** Section heading row that stacks its action under the text on small screens. */
function SectionHead({
	title,
	description,
	action,
	stack = true,
}: {
	title: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	stack?: boolean;
}) {
	return (
		<div
			className={cn(
				"mb-5 flex gap-4",
				stack
					? "flex-col sm:flex-row sm:items-start sm:justify-between"
					: "items-start justify-between",
			)}
		>
			<div className="min-w-0 space-y-1">
				<h2 className="text-base font-semibold tracking-tight text-gray-950 dark:text-gray-50">
					{title}
				</h2>
				{description ? (
					<p className="max-w-[68ch] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
						{description}
					</p>
				) : null}
			</div>
			{action ? <div className="shrink-0">{action}</div> : null}
		</div>
	);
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
				<strong key={key++} className="font-semibold text-gray-950 dark:text-white">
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

function WhatsAppPreviewBubble({
	text,
	senderLabel,
}: {
	text: string;
	senderLabel: string;
}) {
	const lines = text.split(/\r?\n/);

	return (
		<div className="overflow-hidden rounded-xl border border-gray-200/70 dark:border-white/10">
			{/* Chat header, as WhatsApp shows it */}
			<div className="flex items-center gap-3 bg-[#f0f2f5] px-4 py-2.5 dark:bg-[#202c33]">
				<span
					aria-hidden
					className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-xs font-semibold text-white"
				>
					P
				</span>
				<div className="min-w-0">
					<p className="truncate text-[13px] font-medium text-gray-900 dark:text-gray-100">{senderLabel}</p>
					<p className="text-[11px] text-gray-500 dark:text-gray-400">Message preview</p>
				</div>
			</div>

			{/* Chat wallpaper with one outgoing message */}
			<div className="bg-[#efeae2] px-3 py-4 sm:px-5 sm:py-5 dark:bg-[#0b141a]">
				<div className="relative ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3.5 py-2.5 text-[13px] leading-relaxed text-gray-900 sm:max-w-[85%] lg:text-sm dark:bg-[#005c4b] dark:text-gray-100">
					<span
						aria-hidden
						className="absolute top-0 -right-2 h-0 w-0 border-t-[10px] border-r-[10px] border-t-[#d9fdd3] border-r-transparent dark:border-t-[#005c4b]"
					/>
					<div className="space-y-1">
						{lines.map((line, i) => {
							if (!line.trim()) {
								return <div key={i} className="h-1.5" />;
							}
							const isBullet = line.trimStart().startsWith("•");
							return (
								<p
									key={i}
									className={isBullet ? "pl-1.5 text-[12.5px] leading-snug" : "text-[13px] leading-snug"}
								>
									{renderWhatsAppInline(line)}
								</p>
							);
						})}
					</div>
					<div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-gray-500 dark:text-emerald-200/70">
						<span>Now</span>
						<CheckCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" aria-label="Read" />
					</div>
				</div>
			</div>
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
		prefillName || (isFreshUser ? (initialBusiness.name === "Your Business" ? "" : initialBusiness.name) : initialBusiness.name),
	);
	const [websiteUrl, setWebsiteUrl] = useState(prefillUrl || initialBusiness.websiteUrl);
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
		if (waha?.sessionStatus !== "SCAN_QR_CODE" && waha?.sessionStatus !== "STARTING") {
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
				toast.success(`Generated ${data.queries.length} local customer queries.`);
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
				body: JSON.stringify({ action, recipientPhone, language: alertLanguage }),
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
			toast.error(err instanceof Error ? err.message : "WhatsApp action failed");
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
	const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(null);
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
				if (data.schedule.language === "en" || data.schedule.language === "ur") {
					setAlertLanguage(data.schedule.language);
				}
			}
		} catch {}
	}, []);

	// Load on mount, and again whenever a run finishes: a finished run adds a history point.
	useEffect(() => {
		if (!runStatus.running) void loadSchedule();
	}, [runStatus.running, loadSchedule]);

	const saveSchedule = async (patch: { enabled?: boolean; language?: "en" | "ur" }) => {
		const res = await fetch("/api/picked/schedule", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(patch),
		});
		const data = (await res.json()) as ScheduleStatus & { error?: string };
		if (!res.ok) throw new Error(data.error || "Could not update the weekly check");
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
			toast.error(err instanceof Error ? err.message : "Could not update the weekly check");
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

	const engineList = [...(providers.length > 0 ? providers : DEFAULT_ENGINE_CARDS)].sort(
		(a, b) => engineRank(a.provider) - engineRank(b.provider),
	);
	const visibleChecks = runStatus.stageChecks.filter(
		(s) => s.stage !== "06_monitoring-and-alerts",
	);

	const hasAudit = initialAuditSummary.totalQueries > 0;
	const pickTone: Tone = !hasAudit
		? "neutral"
		: initialAuditSummary.aiVisibilityPct >= 50
			? "good"
			: initialAuditSummary.aiVisibilityPct >= 25
				? "warn"
				: "bad";
	const finding = hasAudit
		? `On the last audit, AI picked ${initialBusiness.name} in ${initialAuditSummary.recommendedCount} of ${initialAuditSummary.totalQueries} answers (${initialAuditSummary.aiVisibilityPct}%).`
		: "Add your business and the questions customers ask, then run your first audit.";
	const weeklyOn = scheduleStatus?.schedule.enabled ?? false;
	const nextRunAt = weeklyOn ? (scheduleStatus?.schedule.nextRunAt ?? null) : null;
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
	const selectedEngineNames = engineList
		.filter((card) => selectedEngines.includes(card.provider))
		.map((card) => card.displayName);
	const sessionStatus = waha?.sessionStatus;
	const pairing: { tone: Tone; label: string } =
		sessionStatus === "WORKING"
			? { tone: "good", label: "Connected" }
			: sessionStatus === "SCAN_QR_CODE"
				? { tone: "warn", label: "Ready for QR scan" }
				: sessionStatus === "STARTING"
					? { tone: "neutral", label: "Starting..." }
					: { tone: "neutral", label: "Not paired" };

	return (
		<Page>
			<PageIntro
				eyebrow={isDemo ? "SMASH demo · Read-only monitoring" : "Pipeline control & WhatsApp alerts"}
				title="Setup & monitoring"
				summary={finding}
			/>

			{isDemo ? (
				<EnginePanel
					eyebrow="Read-only SMASH demo"
					title="Configure your own business in a private workspace"
					description="Running new scans, editing queries, and pairing WhatsApp are disabled in the public SMASH demo. Create a free account to set up your own audit."
					action={
						<Link
							href="/signup"
							className="inline-flex h-9 items-center rounded-full bg-emerald-500 px-4 text-xs font-semibold text-emerald-950 hover:bg-emerald-400"
						>
							Audit your business
						</Link>
					}
				/>
			) : null}

			{/* 1. Latest audit: result over time, run now or every week, what the run did */}
			<Section>
				<SectionHead
					title="Latest audit"
					description={
						initialAuditSummary.generatedAt
							? "Run it again any time, for example after you change the setup below."
							: "Save your business profile and queries below, then run your first audit."
					}
				/>
				<div className="grid grid-cols-1 gap-8 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-10">
					<Stat
						label={`AI picked ${initialBusiness.name}`}
						value={
							hasAudit
								? `${initialAuditSummary.recommendedCount} of ${initialAuditSummary.totalQueries}`
								: "—"
						}
						hint={hasAudit ? `${initialAuditSummary.aiVisibilityPct}% of AI answers` : "Awaiting first audit"}
						tone={pickTone}
					/>
					<ResultsOverTime businessName={initialBusiness.name} history={history} nextRunAt={nextRunAt} />
				</div>

				{/* Run now, or every week */}
				<div className="mt-6 space-y-3 border-t border-gray-100 pt-5 dark:border-white/10">
					<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
						<Button
							type="button"
							onClick={() => void handleRunPipeline()}
							disabled={isDemo || runStatus.running}
							className={QUIET_BUTTON}
						>
							{runStatus.running ? (
								<>
									<Loader2 className="h-3.5 w-3.5 animate-spin" />
									Running {runStatus.stage ?? "audit"}...
								</>
							) : (
								"Run fresh audit"
							)}
						</Button>
						<WeeklySwitch
							checked={weeklyOn}
							disabled={isDemo || !scheduleStatus}
							busy={scheduleBusy}
							onToggle={() => void handleToggleWeekly()}
						/>
						{weeklyOn && nextRunAt ? (
							<p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700 tabular-nums dark:text-gray-300">
								<span>Next check: {formatDayTime(nextRunAt)}</span>
								<span className="text-gray-500 dark:text-gray-400">
									Report in {alertLanguage === "ur" ? "Roman Urdu" : "English"}
								</span>
							</p>
						) : null}
					</div>
					<p className="max-w-[75ch] text-xs leading-relaxed text-gray-500 dark:text-gray-400">
						Runs while PICKED is running. Each check uses fresh Olostep data (about 110 credits) and sends the
						WhatsApp report to the number below.
					</p>
					<p className="text-xs text-gray-500 dark:text-gray-400">
						Each run asks{" "}
						{selectedEngineNames.length > 0 ? selectedEngineNames.join(", ") : "no AI apps yet"}.{" "}
						<a
							href="#ai-assistants"
							className={cn(
								LINK,
								"font-medium text-gray-700 underline decoration-gray-300 underline-offset-4 hover:text-gray-950 dark:text-gray-300",
							)}
						>
							Change
						</a>
					</p>
				</div>

				<div className="mt-6 border-t border-gray-100 pt-5 dark:border-white/10">
					<h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">What the last run did</h3>
					<ul className="divide-y divide-gray-100 dark:divide-white/10">
						{visibleChecks.map((item) => (
							<li
								key={item.stage}
								className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
							>
								<div className="flex items-center gap-2.5">
									<span
										className={cn(
											"flex size-4 shrink-0 items-center justify-center rounded-full",
											item.passed
												? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
												: "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400",
										)}
										aria-label={item.passed ? "Done" : "Not done"}
									>
										<Check className="h-2.5 w-2.5" strokeWidth={3} />
									</span>
									<p className="text-sm font-medium text-gray-900 lg:text-[15px] dark:text-gray-100">{item.label}</p>
								</div>
								<p className="pl-[26px] text-sm text-gray-500 tabular-nums sm:pl-0 sm:text-right lg:text-[15px] dark:text-gray-400">
									{item.summary}
								</p>
							</li>
						))}
					</ul>
				</div>

				{runStatus.error && (
					<p className="mt-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
						{runStatus.error}
					</p>
				)}

				<div className="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
					<Provenance>
						Answers come from ChatGPT, Gemini and Perplexity. PICKED reads the pages they cite and tests your website like a customer.
					</Provenance>
					{runStatus.log.length > 0 && (
						<button
							type="button"
							onClick={() => setShowRunLog((v) => !v)}
							className={cn(
								"-mx-1.5 inline-flex min-h-9 shrink-0 items-center gap-1 self-start rounded-md px-1.5 text-xs font-medium text-gray-600 hover:text-gray-950 sm:min-h-8 sm:self-auto dark:text-gray-400 dark:hover:text-gray-100",
								FOCUS,
							)}
						>
							{showRunLog ? (
								<>
									Hide run log
									<ChevronUp className="h-3.5 w-3.5" />
								</>
							) : (
								<>
									View run log
									<ChevronDown className="h-3.5 w-3.5" />
								</>
							)}
						</button>
					)}
				</div>

				{showRunLog && runStatus.log.length > 0 && (
					<pre className="mt-3 max-h-44 overflow-y-auto rounded-lg bg-neutral-950 p-3.5 font-mono text-[11px] leading-relaxed text-neutral-200">
						{runStatus.log.join("\n")}
					</pre>
				)}
			</Section>

			{/* 2. WhatsApp alert: preview, language, pairing and send */}
			<Section>
				<SectionHead
					title="WhatsApp alert"
					description="The summary you get on WhatsApp after each audit. Pair a WhatsApp account by QR code, then send it."
					action={<Verdict tone={pairing.tone}>{pairing.label}</Verdict>}
					stack={false}
				/>
				<div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
					{/* Preview with language switch */}
					<div className="min-w-0">
						{waha?.previewText ? (
							<div className="space-y-3">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<p className="text-sm font-medium text-gray-900 dark:text-gray-100">Message language</p>
									<div
										role="radiogroup"
										aria-label="Alert language"
										className="inline-flex rounded-lg bg-gray-100 p-0.5 dark:bg-white/10"
										onKeyDown={(e) => {
											const step =
												e.key === "ArrowRight" || e.key === "ArrowDown"
													? 1
													: e.key === "ArrowLeft" || e.key === "ArrowUp"
														? -1
														: 0;
											if (!step) return;
											e.preventDefault();
											const idx = LANGUAGES.findIndex(([v]) => v === alertLanguage);
											const option = LANGUAGES[(idx + step + LANGUAGES.length) % LANGUAGES.length];
											if (!option) return;
											const next = option[0];
											chooseLanguage(next);
											e.currentTarget
												.querySelector<HTMLButtonElement>(`[data-value="${next}"]`)
												?.focus();
										}}
									>
										{LANGUAGES.map(([value, label]) => (
											<button
												key={value}
												type="button"
												role="radio"
												data-value={value}
												tabIndex={alertLanguage === value ? 0 : -1}
												aria-checked={alertLanguage === value}
												onClick={() => chooseLanguage(value)}
												className={cn(
													"h-9 rounded-md px-3.5 text-[13px] font-medium transition-colors sm:h-8",
													FOCUS,
													alertLanguage === value
														? "bg-white text-gray-950 ring-1 ring-gray-900/10 dark:bg-neutral-800 dark:text-white dark:ring-white/10"
														: "text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100",
												)}
											>
												{label}
											</button>
										))}
									</div>
								</div>
								<WhatsAppPreviewBubble
									text={
										!hasAudit
											? alertLanguage === "ur"
												? `*PICKED AI report: ${name || "Your Business"}*\n\nPehla audit chalayein taake aapke business ki AI recommendations, competitors, aur fixes yahan tayyar hon.`
												: `*PICKED AI report: ${name || "Your Business"}*\n\nRun your first audit to generate your weekly AI recommendation summary, top rival alert, and priority fix.`
											: alertLanguage === "ur" && waha.previewTextUrdu
												? waha.previewTextUrdu
												: waha.previewText
									}
									senderLabel={`PICKED · ${name || initialBusiness.name}`}
								/>
							</div>
						) : (
							<div className="flex h-full min-h-[180px] items-center justify-center rounded-xl border border-dashed border-gray-200 bg-stone-50/70 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">
								Run an AI visibility audit first to preview and send the WhatsApp alert.
							</div>
						)}
					</div>

					{/* Pairing, recipient and send */}
					<div className="space-y-6">
						<div className="space-y-3">
							<p className="text-sm font-medium text-gray-900 dark:text-gray-100">Sending device</p>
							<div className="flex flex-wrap items-center gap-2">
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={isDemo || wahaBusy}
									onClick={() => void handleWahaAction("start")}
									className={OUTLINE_BUTTON}
								>
									{sessionStatus === "WORKING" ? "Device connected" : "Connect WhatsApp"}
								</Button>
								{sessionStatus === "WORKING" && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										disabled={wahaBusy}
										onClick={() => void handleWahaAction("logout")}
										className={GHOST_BUTTON}
									>
										Disconnect
									</Button>
								)}
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => {
										void loadWaha();
										setQrTick((t) => t + 1);
									}}
									aria-label="Refresh WhatsApp status"
									title="Refresh WhatsApp status"
									className={ICON_BUTTON}
								>
									<RefreshCw className="h-3.5 w-3.5" />
								</Button>
							</div>

							{sessionStatus === "STARTING" && (
								<p className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
									<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
									Preparing QR pairing session...
								</p>
							)}

							{sessionStatus === "SCAN_QR_CODE" && (
								<div className="flex flex-col items-center rounded-xl border border-gray-200/70 bg-white p-4 dark:border-white/10 dark:bg-neutral-900">
									<img
										src={`/api/picked/waha?qr=1&t=${qrTick}`}
										alt="WhatsApp pairing QR code"
										className="h-44 w-44 rounded object-contain"
									/>
									<p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
										In WhatsApp, open Linked devices and tap Link a device.
									</p>
								</div>
							)}
						</div>

						<div className="space-y-2">
							<Label htmlFor="wa-phone" className={LABEL}>
								Recipient WhatsApp number
							</Label>
							<Input
								id="wa-phone"
								placeholder="923001234567"
								value={recipientPhone}
								onChange={(e) => setRecipientPhone(e.target.value)}
								className={INPUT}
							/>
							<p className="text-xs text-gray-500 dark:text-gray-400">
								Include the country code without + (e.g. 923001234567).
							</p>
						</div>

						<div className="space-y-2">
							<Button
								type="button"
								className={cn("w-full", QUIET_BUTTON)}
								disabled={
									isDemo ||
									wahaBusy ||
									!recipientPhone.trim() ||
									waha?.sessionStatus !== "WORKING"
								}
								onClick={() => void handleWahaAction("send")}
							>
								{wahaBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
								Send WhatsApp alert
							</Button>
							{sessionStatus !== "WORKING" ? (
								<p className="text-xs text-gray-500 dark:text-gray-400">
									Connect a WhatsApp device to send.
								</p>
							) : null}
							{waha?.lastReceipt?.sentAt && (
								<p className="text-xs text-emerald-700 dark:text-emerald-400">
									Last alert sent to {formatPhoneDisplay(waha.lastReceipt.recipient)} on{" "}
									{formatWhen(waha.lastReceipt.sentAt)}.
								</p>
							)}
						</div>
					</div>
				</div>
			</Section>

			{/* 3. Setup: business, walkthrough persona, customer questions */}
			<div id="business-setup" className="scroll-mt-6">
			<Section>
				{prefillName ? (
					<div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
						Your business details for <strong>{prefillName}</strong> are pre-filled below. Adjust your questions and click <strong>Save changes</strong> followed by <strong>Run fresh audit</strong> to test it live.
					</div>
				) : null}
				<SectionHead
					title="Business setup"
					description="Your business profile, local competitors, the customer the website walkthrough plays, and the questions PICKED asks AI assistants."
					action={
						<Button
							type="button"
							onClick={() => void handleSaveSetup()}
							disabled={isDemo || savingSetup}
							className={QUIET_BUTTON}
						>
							{savingSetup ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
							Save changes
						</Button>
					}
				/>
				<div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
					<div className="space-y-8">
						<fieldset className="space-y-4">
							<legend className="mb-4 text-sm font-medium text-gray-900 dark:text-gray-100">
								Business
							</legend>
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div className="space-y-2">
									<Label htmlFor="biz-name" className={LABEL}>
										Business name
									</Label>
									<Input
										id="biz-name"
										value={name}
										onChange={(e) => setName(e.target.value)}
										className={INPUT}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="biz-url" className={LABEL}>
										Website URL
									</Label>
									<Input
										id="biz-url"
										value={websiteUrl}
										onChange={(e) => setWebsiteUrl(e.target.value)}
										className={INPUT}
									/>
								</div>
							</div>

							<div className="space-y-2">
								<Label htmlFor="biz-cat" className={LABEL}>
									Category
								</Label>
								<Input
									id="biz-cat"
									value={category}
									onChange={(e) => setCategory(e.target.value)}
									className={INPUT}
								/>
							</div>

							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div className="space-y-2">
									<Label htmlFor="biz-area" className={LABEL}>
										Neighborhood
									</Label>
									<Input
										id="biz-area"
										value={neighborhood}
										onChange={(e) => setNeighborhood(e.target.value)}
										className={INPUT}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="biz-city" className={LABEL}>
										City
									</Label>
									<Input
										id="biz-city"
										value={city}
										onChange={(e) => setCity(e.target.value)}
										className={INPUT}
									/>
								</div>
							</div>

							<div className="space-y-2">
								<Label htmlFor="biz-comps" className={LABEL}>
									Known local competitors (comma-separated)
								</Label>
								<Input
									id="biz-comps"
									value={competitorsText}
									onChange={(e) => setCompetitorsText(e.target.value)}
									className={INPUT}
								/>
							</div>
						</fieldset>

						<fieldset className="space-y-4">
							<legend className="mb-4 text-sm font-medium text-gray-900 dark:text-gray-100">
								Website walkthrough
							</legend>
							<div className="space-y-2">
								<Label htmlFor="persona-name" className={LABEL}>
									Customer persona
								</Label>
								<Input
									id="persona-name"
									placeholder="e.g. Budget-conscious local diner"
									value={personaName}
									onChange={(e) => setPersonaName(e.target.value)}
									className={INPUT}
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="persona-obj" className={LABEL}>
									Customer goal on website
								</Label>
								<Textarea
									id="persona-obj"
									rows={2}
									className={cn("resize-none text-sm leading-relaxed", FIELD)}
									placeholder="Find menu prices and how to order"
									value={personaObjective}
									onChange={(e) => setPersonaObjective(e.target.value)}
								/>
							</div>
						</fieldset>
					</div>

					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
							<div className="space-y-0.5">
								<Label htmlFor="biz-queries" className="text-sm font-medium text-gray-900 dark:text-gray-100">
									Questions customers ask
								</Label>
								<p className="text-xs text-gray-500 dark:text-gray-400">One per line. PICKED asks each AI assistant every one.</p>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void handleAutoGenerateQueries()}
								disabled={generatingQueries}
								className={cn("shrink-0 self-start text-xs sm:self-auto", OUTLINE_BUTTON)}
							>
								{generatingQueries ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
								Generate questions
							</Button>
						</div>
						<Textarea
							id="biz-queries"
							rows={9}
							className={cn("resize-y text-sm leading-relaxed", FIELD)}
							value={queriesText}
							onChange={(e) => setQueriesText(e.target.value)}
						/>
					</div>
				</div>
			</Section>
			</div>

			{/* 4. AI assistants the audit asks */}
			<div id="ai-assistants" className="scroll-mt-6">
				<Section>
					<SectionHead
						title="AI assistants"
						description="ChatGPT and Gemini run in guest mode out of the box. Connect an account for Perplexity (or optional custom sessions). Ticked assistants are asked on the next run."
						action={
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => void loadProviders()}
								aria-label="Refresh AI engine status"
								title="Refresh AI engine status"
								className={ICON_BUTTON}
							>
								<RefreshCw className="h-3.5 w-3.5" />
							</Button>
						}
						stack={false}
					/>
					<ul className="divide-y divide-gray-100 dark:divide-white/10">
						{engineList.map((card) => {
							const isPerplexity = card.provider === "perplexity";
							const checked = selectedEngines.includes(card.provider);
							return (
								<li
									key={card.provider}
									className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
								>
									<label className="flex min-w-0 cursor-pointer items-center gap-3">
										<Checkbox
											checked={checked}
											onCheckedChange={() => toggleEngine(card.provider)}
											className={cn("rounded-[4px] shadow-none", FOCUS)}
										/>
										<img
											src={getModelFavicon(card.provider)}
											alt={`${card.displayName} icon`}
											className="h-5 w-5 shrink-0 rounded"
										/>
										<div className="min-w-0">
											<p className="text-sm font-medium text-gray-900 dark:text-gray-100">
												{card.displayName}
											</p>
											<p className="text-xs text-gray-500 dark:text-gray-400">
												{card.status.connected
													? "Connected account active"
													: isPerplexity
														? "Sign in recommended (guest limit applies)"
														: "Guest mode active (sign-in optional)"}
											</p>
										</div>
									</label>

									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={connectingProvider === card.provider}
										onClick={() => void handleConnectProvider(card.provider)}
										className={cn("shrink-0 text-xs", OUTLINE_BUTTON)}
									>
										{connectingProvider === card.provider ? (
											<Loader2 className="h-3.5 w-3.5 animate-spin" />
										) : card.status.connected ? (
											"Reconnect"
										) : (
											"Connect"
										)}
									</Button>
								</li>
							);
						})}
					</ul>
				</Section>
			</div>
		</Page>
	);
}
