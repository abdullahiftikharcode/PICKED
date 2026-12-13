"use client";

import type { StageCheckStatus } from "@/lib/picked/load-bundle";
import { Button, toast } from "@picked/ui";
import { cn } from "@picked/utils";
import { Check, Loader2, Play, ChevronDown, ChevronUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

export type LiveRunStatus = {
	running: boolean;
	stage: string | null;
	startedAt?: string | null;
	finishedAt?: string | null;
	error: string | null;
	log: string[];
	stageChecks: StageCheckStatus[];
};

export function usePickedRunStatus() {
	const router = useRouter();
	const [status, setStatus] = useState<LiveRunStatus | null>(null);
	const [starting, setStarting] = useState(false);
	const wasRunning = useRef(false);

	const refresh = useCallback(async () => {
		try {
			const res = await fetch("/api/picked/run", { cache: "no-store" });
			if (!res.ok) return null;
			const data = (await res.json()) as LiveRunStatus;
			setStatus(data);
			return data;
		} catch {
			return null;
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	useEffect(() => {
		if (!status?.running) {
			if (wasRunning.current) {
				wasRunning.current = false;
				if (status && !status.error) {
					toast.success("Fresh AI visibility scan finished.");
					router.refresh();
				} else if (status?.error) {
					toast.error(status.error);
				}
			}
			return;
		}
		wasRunning.current = true;
		const id = setInterval(() => {
			void refresh();
		}, 2500);
		return () => clearInterval(id);
	}, [status, refresh, router]);

	const startScan = useCallback(
		async (opts?: { providers?: string[] }) => {
			setStarting(true);
			try {
				const res = await fetch("/api/picked/run", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						providers: opts?.providers ?? ["chatgpt", "gemini", "perplexity"],
						refreshDiscovery: true,
						refreshOlostep: true,
						refreshJourney: true,
					}),
				});
				const data = (await res.json()) as { error?: string };
				if (!res.ok) {
					throw new Error(data.error || "Could not start scan");
				}
				toast.success("AI visibility scan started in the background.");
				await refresh();
				return true;
			} catch (err) {
				toast.error(err instanceof Error ? err.message : "Could not start scan");
				return false;
			} finally {
				setStarting(false);
			}
		},
		[refresh],
	);

	return { status, starting, refresh, startScan };
}

export function RunScanButton({
	variant = "default",
	size = "sm",
	label = "Run scan",
	className,
}: {
	variant?: "default" | "outline";
	size?: "sm" | "default";
	label?: string;
	className?: string;
}) {
	const { status, starting, startScan } = usePickedRunStatus();
	const isRunning = Boolean(status?.running || starting);

	return (
		<Button
			type="button"
			variant={variant}
			size={size}
			disabled={isRunning}
			onClick={() => void startScan()}
			className={cn(
				"gap-1.5 rounded-md shadow-none hover:shadow-none",
				variant === "outline" && "ring-1 ring-gray-200 ring-inset dark:ring-white/10",
				className,
			)}
		>
			{isRunning ? (
				<>
					<Loader2 className="size-3.5 animate-spin" aria-hidden />
					<span>{status?.stage ? `Scanning (${status.stage})` : "Starting scan..."}</span>
				</>
			) : (
				<>
					<Play className="size-3.5" aria-hidden />
					<span>{label}</span>
				</>
			)}
		</Button>
	);
}

export function LiveScanBanner() {
	const { status } = usePickedRunStatus();
	const [showLog, setShowLog] = useState(false);

	if (!status || (!status.running && !status.error)) return null;

	return (
		<div
			className={cn(
				"rounded-2xl border px-5 py-4 sm:px-6",
				status.error
					? "border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100"
					: "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100",
			)}
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2.5 text-sm font-medium">
					{status.running ? (
						<Loader2 className="size-4 shrink-0 animate-spin text-emerald-700 dark:text-emerald-300" />
					) : (
						<Check className="size-4 shrink-0 text-rose-700 dark:text-rose-300" />
					)}
					<span>
						{status.running
							? `Running live PICKED audit: ${status.stage ?? "initializing"}...`
							: `Last scan stopped with error: ${status.error}`}
					</span>
				</div>
				{status.log.length > 0 ? (
					<button
						type="button"
						onClick={() => setShowLog((v) => !v)}
						className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
					>
						{showLog ? (
							<>
								Hide log <ChevronUp className="size-3.5" />
							</>
						) : (
							<>
								View log <ChevronDown className="size-3.5" />
							</>
						)}
					</button>
				) : null}
			</div>
			{showLog && status.log.length > 0 ? (
				<pre className="mt-3 max-h-48 overflow-y-auto rounded-lg bg-neutral-950 p-3 font-mono text-xs leading-relaxed text-neutral-200">
					{status.log.slice(-30).join("\n")}
				</pre>
			) : null}
		</div>
	);
}
