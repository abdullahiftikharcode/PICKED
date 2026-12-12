"use client";

import type { StageCheckStatus } from "@/lib/picked/load-bundle";
import type {
	PickedBusiness,
	PickedPersona,
	PickedQuery,
} from "@/lib/picked/types";
import {
	Button,
	Card,
	Checkbox,
	Input,
	Label,
	Textarea,
	toast,
} from "@picked/ui";
import { formatDate, getModelFavicon } from "@picked/utils";
import {
	Check,
	CheckCheck,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Loader2,
	MessageCircle,
	Play,
	QrCode,
	RefreshCw,
	Save,
	Send,
	Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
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
		<div className="rounded-[var(--app-radius)] border border-emerald-200/70 bg-[#efeae2] p-4 dark:border-emerald-900/50 dark:bg-[#0b141a]">
			<div className="mb-2 flex items-center justify-between">
				<span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">
					Message preview
				</span>
				<span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-2 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
					WhatsApp format
				</span>
			</div>

			<div className="max-w-lg rounded-xl rounded-tl-sm border border-emerald-900/5 bg-[#d9fdd3] px-3.5 py-2.5 text-[13px] leading-relaxed text-gray-900 shadow-xs dark:border-emerald-800/30 dark:bg-[#005c4b] dark:text-gray-100">
				<p className="mb-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
					{senderLabel}
				</p>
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
				<div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-gray-500 dark:text-emerald-200/70">
					<span>Now</span>
					<CheckCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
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
	const router = useRouter();

	// Business & Intent Setup state
	const [name, setName] = useState(initialBusiness.name);
	const [websiteUrl, setWebsiteUrl] = useState(initialBusiness.websiteUrl);
	const [category, setCategory] = useState(initialBusiness.category);
	const [neighborhood, setNeighborhood] = useState(
		initialBusiness.neighborhood ?? "",
	);
	const [city, setCity] = useState(initialBusiness.city);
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
				body: JSON.stringify({ action, recipientPhone }),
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

	const engineList = providers.length > 0 ? providers : DEFAULT_ENGINE_CARDS;
	const visibleChecks = runStatus.stageChecks.filter(
		(s) => s.stage !== "06_monitoring-and-alerts",
	);

	return (
		<div className="web-page-wide">
			<div className="web-page-wide-inner">
				<div className="ui-stagger space-y-6">
					{/* Top Bar: Audit Schedule & Summary (customer-facing, zero internal stage IDs) */}
					<Card className="p-6">
						<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
							<div className="space-y-1">
								<div className="flex flex-wrap items-center gap-2.5">
									<h2 className="text-lg font-semibold tracking-tight text-gray-950 dark:text-gray-50">
										AI Visibility Audit
									</h2>
									{initialAuditSummary.totalQueries > 0 ? (
										<span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
											<CheckCircle2 className="h-3.5 w-3.5" />
											{initialAuditSummary.recommendedCount}/
											{initialAuditSummary.totalQueries} picked (
											{initialAuditSummary.aiVisibilityPct}%)
										</span>
									) : (
										<span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-stone-50 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-300">
											Awaiting first audit
										</span>
									)}
								</div>
								<p className="max-w-[65ch] text-xs leading-relaxed text-muted-foreground">
									{initialAuditSummary.generatedAt
										? `Last updated ${formatDate(initialAuditSummary.generatedAt)}. Update your business details below or re-run across connected AI engines.`
										: "Save your business profile and queries below, then run your first audit."}
								</p>
							</div>

							<div className="flex shrink-0 flex-wrap items-center gap-2.5">
								{runStatus.log.length > 0 && (
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => setShowRunLog((v) => !v)}
									>
										{showRunLog ? (
											<>
												Hide run log
												<ChevronUp className="ml-1.5 h-3.5 w-3.5" />
											</>
										) : (
											<>
												View run log
												<ChevronDown className="ml-1.5 h-3.5 w-3.5" />
											</>
										)}
									</Button>
								)}
								<Button
									type="button"
									onClick={() => void handleRunPipeline()}
									disabled={runStatus.running}
								>
									{runStatus.running ? (
										<>
											<Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
											Running {runStatus.stage ?? "audit"}...
										</>
									) : (
										<>
											<Play className="mr-1.5 h-3.5 w-3.5" />
											Run fresh audit
										</>
									)}
								</Button>
							</div>
						</div>

						{/* Concise non-technical status strip */}
						<div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-gray-100 pt-4 dark:border-gray-800 sm:grid-cols-2 lg:grid-cols-5">
							{visibleChecks.map((item) => (
								<div
									key={item.stage}
									className="flex items-start gap-2 rounded-[var(--app-radius)] bg-stone-50/80 px-3 py-2.5 dark:bg-neutral-900/60"
								>
									<span
										className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
											item.passed
												? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
												: "bg-stone-200 text-gray-500 dark:bg-neutral-800 dark:text-gray-400"
										}`}
									>
										<Check className="h-2.5 w-2.5" />
									</span>
									<div className="min-w-0">
										<p className="text-xs font-medium text-gray-900 dark:text-gray-100">
											{item.label}
										</p>
										<p className="mt-0.5 text-[11px] leading-snug text-muted-foreground tabular-nums">
											{item.summary}
										</p>
									</div>
								</div>
							))}
						</div>

						{runStatus.error && (
							<p className="mt-3 rounded-[var(--app-radius)] border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
								{runStatus.error}
							</p>
						)}

						{showRunLog && runStatus.log.length > 0 && (
							<pre className="mt-4 max-h-44 overflow-y-auto rounded-[var(--app-radius)] bg-neutral-950 p-3.5 text-[11px] leading-relaxed text-neutral-200">
								{runStatus.log.join("\n")}
							</pre>
						)}
					</Card>

					{/* Full-Width Spacious Business Profile & Customer Intents */}
					<Card className="p-6">
						<div className="flex flex-col gap-3 border-b border-gray-100 pb-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
									Target Business &amp; Customer Intents
								</h2>
								<p className="mt-1 max-w-[65ch] text-xs text-muted-foreground">
									Configure your business profile, local competitors, buyer persona, and customer questions tested across AI assistants.
								</p>
							</div>
							<Button
								type="button"
								onClick={() => void handleSaveSetup()}
								disabled={savingSetup}
								className="shrink-0"
							>
								{savingSetup ? (
									<Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
								) : (
									<Save className="mr-1.5 h-3.5 w-3.5" />
								)}
								Save changes
							</Button>
						</div>

						<div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
							{/* Left column: Business profile */}
							<div className="space-y-4 lg:col-span-6">
								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="biz-name" className="text-xs font-medium">
											Business name
										</Label>
										<Input
											id="biz-name"
											value={name}
											onChange={(e) => setName(e.target.value)}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="biz-url" className="text-xs font-medium">
											Website URL
										</Label>
										<Input
											id="biz-url"
											value={websiteUrl}
											onChange={(e) => setWebsiteUrl(e.target.value)}
										/>
									</div>
								</div>

								<div className="space-y-2">
									<Label htmlFor="biz-cat" className="text-xs font-medium">
										Category
									</Label>
									<Input
										id="biz-cat"
										value={category}
										onChange={(e) => setCategory(e.target.value)}
									/>
								</div>

								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="biz-area" className="text-xs font-medium">
											Neighborhood
										</Label>
										<Input
											id="biz-area"
											value={neighborhood}
											onChange={(e) => setNeighborhood(e.target.value)}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="biz-city" className="text-xs font-medium">
											City
										</Label>
										<Input
											id="biz-city"
											value={city}
											onChange={(e) => setCity(e.target.value)}
										/>
									</div>
								</div>

								<div className="space-y-2">
									<Label htmlFor="biz-comps" className="text-xs font-medium">
										Known local competitors (comma-separated)
									</Label>
									<Input
										id="biz-comps"
										value={competitorsText}
										onChange={(e) => setCompetitorsText(e.target.value)}
									/>
								</div>

								<div className="space-y-2">
									<Label htmlFor="persona-name" className="text-xs font-medium">
										Website walkthrough persona
									</Label>
									<Input
										id="persona-name"
										placeholder="e.g. Budget-conscious local diner"
										value={personaName}
										onChange={(e) => setPersonaName(e.target.value)}
									/>
								</div>

								<div className="space-y-2">
									<Label htmlFor="persona-obj" className="text-xs font-medium">
										Customer goal on website
									</Label>
									<Textarea
										id="persona-obj"
										rows={2}
										className="resize-none text-sm leading-relaxed"
										placeholder="Find menu prices and how to order"
										value={personaObjective}
										onChange={(e) => setPersonaObjective(e.target.value)}
									/>
								</div>
							</div>

							{/* Right column: Customer queries */}
							<div className="flex flex-col space-y-2 lg:col-span-6">
								<div className="flex items-center justify-between">
									<Label htmlFor="biz-queries" className="text-xs font-medium">
										Customer-intent queries (one per line)
									</Label>
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => void handleAutoGenerateQueries()}
										disabled={generatingQueries}
										className="h-7 px-2.5 text-xs"
									>
										{generatingQueries ? (
											<Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
										) : (
											<Sparkles className="mr-1.5 h-3 w-3" />
										)}
										Auto-generate
									</Button>
								</div>
								<Textarea
									id="biz-queries"
									rows={9}
									className="flex-1 resize-y text-sm leading-relaxed"
									value={queriesText}
									onChange={(e) => setQueriesText(e.target.value)}
								/>
							</div>
						</div>
					</Card>

					{/* Bottom Row: AI Engines (5 cols) + WhatsApp Alerts (7 cols) */}
					<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
						{/* AI Engines Card */}
						<Card className="p-6 lg:col-span-5">
							<div className="flex items-start justify-between gap-2">
								<div>
									<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
										AI Assistants
									</h2>
									<p className="mt-1 text-xs leading-relaxed text-muted-foreground">
										ChatGPT and Gemini run in guest mode out of the box. Connect an account for Perplexity (or optional custom sessions).
									</p>
								</div>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => void loadProviders()}
									aria-label="Refresh AI engine status"
								>
									<RefreshCw className="h-3.5 w-3.5" />
								</Button>
							</div>

							<div className="mt-5 space-y-3">
								{engineList.map((card) => {
									const isPerplexity = card.provider === "perplexity";
									const checked = selectedEngines.includes(card.provider);
									return (
										<div
											key={card.provider}
											className="ui-list-item flex items-center justify-between gap-3 rounded-[var(--app-radius)] border border-gray-100 bg-white px-4 py-3 dark:border-gray-800 dark:bg-neutral-950"
										>
											<label className="flex min-w-0 cursor-pointer items-center gap-3">
												<Checkbox
													checked={checked}
													onCheckedChange={() => toggleEngine(card.provider)}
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
													<p className="text-[11px] text-muted-foreground">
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
												className="shrink-0 text-xs"
											>
												{connectingProvider === card.provider ? (
													<Loader2 className="h-3.5 w-3.5 animate-spin" />
												) : card.status.connected ? (
													"Reconnect"
												) : (
													"Connect"
												)}
											</Button>
										</div>
									);
								})}
							</div>
						</Card>

						{/* WAHA WhatsApp Alerts Card */}
						<Card className="p-6 lg:col-span-7">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div>
									<div className="flex items-center gap-2">
										<MessageCircle className="h-4 w-4 text-emerald-600" />
										<h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg dark:text-gray-100">
											WhatsApp Alerts
										</h2>
									</div>
									<p className="mt-1 text-xs text-muted-foreground">
										Pair a WhatsApp account via QR code and send formatted visibility alerts to business owners.
									</p>
								</div>
								<span
									className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
										waha?.sessionStatus === "WORKING"
											? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
											: waha?.sessionStatus === "SCAN_QR_CODE"
												? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
												: "bg-stone-100 text-gray-600 dark:bg-neutral-900 dark:text-gray-400"
									}`}
								>
									{waha?.sessionStatus === "WORKING"
										? "Connected"
										: waha?.sessionStatus === "SCAN_QR_CODE"
											? "Ready for QR scan"
											: waha?.sessionStatus === "STARTING"
												? "Starting..."
												: "Not paired"}
								</span>
							</div>

							<div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
								{/* Left: Controls + Phone + Send */}
								<div className="space-y-4 xl:col-span-5">
									<div className="flex flex-wrap items-center gap-2">
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={wahaBusy}
											onClick={() => void handleWahaAction("start")}
										>
											<QrCode className="mr-1.5 h-3.5 w-3.5" />
											{waha?.sessionStatus === "WORKING"
												? "Device connected"
												: "Connect WhatsApp"}
										</Button>
										{waha?.sessionStatus === "WORKING" && (
											<Button
												type="button"
												variant="ghost"
												size="sm"
												disabled={wahaBusy}
												onClick={() => void handleWahaAction("logout")}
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
										>
											<RefreshCw className="h-3.5 w-3.5" />
										</Button>
									</div>

									{waha?.sessionStatus === "STARTING" && (
										<div className="flex items-center gap-2 rounded-[var(--app-radius)] border border-gray-100 bg-stone-50/70 p-3.5 text-xs text-muted-foreground dark:border-gray-800 dark:bg-neutral-900/60">
											<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
											Preparing QR pairing session...
										</div>
									)}

									{waha?.sessionStatus === "SCAN_QR_CODE" && (
										<div className="flex flex-col items-center rounded-[var(--app-radius)] border border-amber-200/80 bg-white p-3.5 dark:border-amber-900/50 dark:bg-neutral-900">
											<img
												src={`/api/picked/waha?qr=1&t=${qrTick}`}
												alt="WhatsApp pairing QR code"
												className="h-44 w-44 rounded object-contain"
											/>
											<p className="mt-2 text-center text-[11px] text-muted-foreground">
												WhatsApp -&gt; Linked Devices -&gt; Link a Device
											</p>
										</div>
									)}

									<div className="space-y-2">
										<Label htmlFor="wa-phone" className="text-xs font-medium">
											Recipient WhatsApp number
										</Label>
										<Input
											id="wa-phone"
											placeholder="923001234567"
											value={recipientPhone}
											onChange={(e) => setRecipientPhone(e.target.value)}
										/>
										<p className="text-[11px] text-muted-foreground">
											Include country code without + (e.g. 923001234567).
										</p>
									</div>

									<Button
										type="button"
										className="w-full"
										disabled={
											wahaBusy ||
											!recipientPhone.trim() ||
											waha?.sessionStatus !== "WORKING"
										}
										onClick={() => void handleWahaAction("send")}
									>
										{wahaBusy ? (
											<Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
										) : (
											<Send className="mr-1.5 h-3.5 w-3.5" />
										)}
										Send WhatsApp alert
									</Button>

									{waha?.lastReceipt?.sentAt && (
										<p className="text-xs text-emerald-700 dark:text-emerald-300">
											Last alert sent to {formatPhoneDisplay(waha.lastReceipt.recipient)} on{" "}
											{formatDate(waha.lastReceipt.sentAt)}.
										</p>
									)}
								</div>

								{/* Right: Rendered WhatsApp Message Bubble */}
								<div className="xl:col-span-7">
									{waha?.previewText ? (
										<WhatsAppPreviewBubble
											text={waha.previewText}
											senderLabel={`PICKED · ${name || initialBusiness.name}`}
										/>
									) : (
										<div className="flex h-full min-h-[180px] items-center justify-center rounded-[var(--app-radius)] border border-dashed border-gray-200 bg-stone-50/70 p-6 text-center text-xs text-muted-foreground dark:border-gray-800 dark:bg-neutral-900/50">
											Run an AI visibility audit first to preview and dispatch live WhatsApp alert summaries.
										</div>
									)}
								</div>
							</div>
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
