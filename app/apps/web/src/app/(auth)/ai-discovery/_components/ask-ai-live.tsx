"use client";

import { ChipList, EnginePanel, Verdict } from "@/components/picked/primitives";
import { useWorkspaceMode } from "@/components/picked/workspace-mode";
import type { PickedBusiness } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ChevronDown, Loader2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { AnswerBody, FactLabel, PlaceNames, SourceList } from "./answer-detail";

type AskResult = {
	question: string;
	answeredAt: string;
	olostepId: string | null;
	country: string;
	verdict: {
		mentioned: boolean;
		recommended: boolean;
		position: number | null;
		competitors: string[];
		verdict: string;
	};
	answer: string;
	sources: Array<{ url: string; title: string; domain: string | null }>;
	places: string[];
	searches: string[];
};

/** Short category phrase, e.g. "Smash burgers & fast-casual restaurant" -> "smash burgers". */
function categoryPhrase(category: string): string {
	const first = category.split(/&|,|\/|\(| and /)[0]?.trim().toLowerCase();
	return first || "places";
}

function exampleQuestions(business: PickedBusiness): string[] {
	const area = [business.neighborhood, business.city].filter(Boolean).join(" ");
	const term = categoryPhrase(business.category);
	return [
		`What are the best ${term} in ${area}?`,
		`Where should I go for ${term} near ${business.neighborhood || business.city} tonight?`,
		`Is ${business.name} in ${business.city} worth it?`,
	];
}

function LiveVerdict({ verdict }: { verdict: AskResult["verdict"] }) {
	const big = "px-3 py-1.5 text-sm";
	if (verdict.recommended) {
		return (
			<Verdict tone="good" className={big}>
				Recommended{verdict.position ? ` #${verdict.position}` : ""}
			</Verdict>
		);
	}
	if (verdict.mentioned) {
		return (
			<Verdict tone="warn" className={big}>
				Mentioned, not recommended
			</Verdict>
		);
	}
	return (
		<Verdict tone="bad" className={big}>
			Not mentioned
		</Verdict>
	);
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
	return (
		<div className="space-y-1.5">
			<FactLabel>{label}</FactLabel>
			{children}
		</div>
	);
}

/** Expected wait for one live answer; the bar stops short of full until it lands. */
const TYPICAL_SECONDS = 60;

export function AskAiLive({ business }: { business: PickedBusiness }) {
	const { isDemo } = useWorkspaceMode();
	const examples = useMemo(() => exampleQuestions(business), [business]);
	const [question, setQuestion] = useState("");
	const [loading, setLoading] = useState(false);
	const [elapsed, setElapsed] = useState(0);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<AskResult | null>(null);
	const [showAnswer, setShowAnswer] = useState(false);

	useEffect(() => {
		if (!loading) return;
		const started = Date.now();
		setElapsed(0);
		const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
		return () => clearInterval(timer);
	}, [loading]);

	const ask = async (text: string) => {
		const q = text.trim();
		if (!q || loading) return;
		setQuestion(q);
		setLoading(true);
		setError(null);
		setResult(null);
		setShowAnswer(false);
		try {
			const res = await fetch("/api/picked/ask", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ question: q }),
			});
			const data = (await res.json()) as AskResult & { error?: string };
			if (!res.ok) throw new Error(data.error || "Asking ChatGPT failed.");
			setResult(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Asking ChatGPT failed.");
		} finally {
			setLoading(false);
		}
	};

	const onSubmit = (e: FormEvent) => {
		e.preventDefault();
		void ask(question);
	};

	const progress = Math.min(0.92, elapsed / (TYPICAL_SECONDS * 1.4));

	return (
		<div id="ask-live" className="scroll-mt-6">
			<EnginePanel
				eyebrow="Olostep live @olostep/chatgpt-results"
				title="Ask ChatGPT live"
				description="Type any question a customer might ask. PICKED asks ChatGPT through Olostep right now (usually 20–90 seconds) and checks whether it picks you."
				action={
					isDemo ? (
						<Link
							href="/signup"
							className="inline-flex h-8 items-center rounded-full bg-emerald-500 px-3.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400"
						>
							Audit your business
						</Link>
					) : null
				}
			>
				{isDemo ? (
					<div className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm text-white/80">
						Live query execution is enabled inside your personal workspace.{" "}
						<Link href="/signup" className="font-semibold text-emerald-300 underline underline-offset-4">
							Create a free account
						</Link>{" "}
						to test custom customer questions live.
					</div>
				) : (
					<>
						<form onSubmit={onSubmit} className="flex flex-col gap-2.5 sm:flex-row">
							<input
								value={question}
								onChange={(e) => setQuestion(e.target.value)}
								placeholder={examples[0]}
								maxLength={300}
								disabled={loading}
								aria-label="Customer question"
								className="h-11 w-full min-w-0 rounded-xl border border-white/15 bg-white/10 px-3.5 text-[15px] text-white transition-colors placeholder:text-white/50 focus:border-emerald-400 focus:outline-none disabled:opacity-50 sm:w-auto sm:flex-1"
							/>
							<button
								type="submit"
								disabled={loading || !question.trim()}
								className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-emerald-950 tabular-nums transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
							>
								{loading ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
								{loading ? `Asking… ${elapsed}s` : "Ask ChatGPT"}
							</button>
						</form>

						<div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-2">
							<span className="text-xs text-white/55">Examples</span>
							{examples.map((ex) => (
								<button
									key={ex}
									type="button"
									data-example
									disabled={loading}
									onClick={() => void ask(ex)}
									className="min-h-9 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-left text-[13px] text-white/80 transition-colors hover:border-emerald-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-50 sm:min-h-8"
								>
									{ex}
								</button>
							))}
						</div>
					</>
				)}

				{loading ? (
					<div className="mt-4 border-t border-white/10 pt-5" aria-live="polite">
						<div className="flex items-center justify-between gap-4">
							<p className="min-w-0 text-sm text-white/85">
								ChatGPT is answering through Olostep… <span className="tabular-nums">{elapsed}s</span>
							</p>
							<p className="hidden shrink-0 text-xs text-white/55 sm:block">Usually 20–90 seconds</p>
						</div>
						<p className="mt-1 truncate text-xs text-white/55" title={question}>
							&ldquo;{question}&rdquo;
						</p>
						<div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
							<div
								className="h-full rounded-full bg-emerald-400 transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
								style={{ width: `${Math.max(4, progress * 100)}%` }}
							/>
						</div>
					</div>
				) : null}

				{error ? (
					<div
						role="alert"
						className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200"
					>
						{error}
					</div>
				) : null}

				{result ? (
					<div className="mt-5 rounded-xl bg-white p-5 text-gray-900 shadow-lg dark:bg-neutral-950 dark:text-gray-100">
						<p className="text-xs text-gray-500 dark:text-gray-400">
							&ldquo;{result.question}&rdquo;
						</p>
						<div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
							<LiveVerdict verdict={result.verdict} />
							{result.verdict.verdict ? (
								<p className="max-w-[64ch] text-[17px] leading-snug font-medium text-pretty text-gray-900 dark:text-gray-100">
									{result.verdict.verdict}
								</p>
							) : null}
						</div>

						<div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
							<div className="min-w-0 space-y-6">
								{result.verdict.competitors.length > 0 ? (
									<Fact label={result.verdict.recommended ? "Also recommended" : "Recommended instead"}>
										<ChipList items={result.verdict.competitors} max={6} />
									</Fact>
								) : null}

								{result.searches.length > 0 ? (
									<Fact label="ChatGPT searched for">
										{result.searches.map((s) => (
											<p key={s} className="text-sm leading-snug font-medium text-gray-900 dark:text-gray-100">
												&ldquo;{s}&rdquo;
											</p>
										))}
									</Fact>
								) : null}

								{result.places.length > 0 ? (
									<Fact label="Map cards shown">
										<p className="text-sm leading-relaxed">
											<PlaceNames places={result.places} businessName={business.name} />
										</p>
									</Fact>
								) : null}

								<div>
									<button
										type="button"
										data-answer-toggle
										onClick={() => setShowAnswer((v) => !v)}
										className="inline-flex min-h-9 items-center gap-1.5 rounded-sm text-sm font-medium text-gray-700 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white sm:min-h-8 dark:text-gray-300 dark:hover:text-white"
										aria-expanded={showAnswer}
									>
										<ChevronDown
											className={cn(
												"size-4 text-gray-400 transition-transform motion-reduce:transition-none",
												showAnswer ? "rotate-0" : "-rotate-90",
											)}
											aria-hidden
										/>
										{showAnswer ? "Hide ChatGPT's full answer" : "Show ChatGPT's full answer"}
									</button>
									{showAnswer ? <AnswerBody markdown={result.answer} /> : null}
								</div>
							</div>

							<div className="min-w-0 space-y-4">
								{result.sources.length > 0 ? (
									<Fact
										label={
											<>
												Top sources ChatGPT cited
												<span className="ml-1.5 font-normal tabular-nums">({result.sources.length})</span>
											</>
										}
									>
										<SourceList sources={result.sources} shown={5} />
									</Fact>
								) : null}
								<div className="space-y-1 border-t border-gray-100 pt-3 dark:border-white/10">
									<p className="text-xs text-gray-600 dark:text-gray-400">
										Asked live from {result.country} through Olostep
									</p>
									{result.olostepId ? (
										<p className="font-mono text-xs text-gray-500 dark:text-gray-400">{result.olostepId}</p>
									) : null}
								</div>
							</div>
						</div>
					</div>
				) : null}
			</EnginePanel>
		</div>
	);
}
