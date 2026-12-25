"use client";

import { ChipList, Section, buttonClass } from "@/components/picked/primitives";
import { useWorkspaceMode } from "@/components/picked/workspace-mode";
import type { PickedBusiness } from "@/lib/picked/types";
import { cn } from "@picked/utils";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useMemo,
	useState,
} from "react";
import {
	AnswerBody,
	FactLabel,
	OutcomeHeading,
	PlaceNames,
	SearchList,
	SourceList,
	outcomeOf,
} from "./answer-detail";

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

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white";

/** Short category phrase, e.g. "Smash burgers & fast-casual restaurant" -> "smash burgers". */
function categoryPhrase(category: string): string {
	const first = category
		.split(/&|,|\/|\(| and /)[0]
		?.trim()
		.toLowerCase();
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

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
	return (
		<div className="space-y-2.5">
			<FactLabel>{label}</FactLabel>
			{children}
		</div>
	);
}

/** Expected wait for one live answer; the bar stops short of full until it lands. */
const TYPICAL_SECONDS = 45;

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
		const timer = setInterval(
			() => setElapsed(Math.round((Date.now() - started) / 1000)),
			1000,
		);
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
		<Section
			id="ask-live"
			title="Ask ChatGPT live"
			description={`Type any question a customer might ask. PICKED asks ChatGPT right now and checks whether it picks ${business.name}.`}
		>
			{isDemo ? (
				<div className="flex flex-col gap-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200 ring-inset sm:flex-row sm:items-center sm:justify-between dark:bg-white/5 dark:ring-white/10">
					<p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
						Live questions run inside your own workspace, so the public demo
						stays read-only.
					</p>
					<Link
						href="/signup"
						className={buttonClass("primary", "sm", "self-start sm:self-auto")}
					>
						Audit your business
					</Link>
				</div>
			) : (
				<>
					<form
						onSubmit={onSubmit}
						className={cn(
							"flex flex-col gap-2 rounded-xl bg-white p-1.5 ring-1 ring-stone-300 transition-shadow duration-150 ring-inset sm:flex-row sm:items-center",
							"focus-within:ring-2 focus-within:ring-gray-950 dark:bg-neutral-950 dark:ring-white/15 dark:focus-within:ring-white",
							loading && "bg-stone-50 dark:bg-white/5",
						)}
					>
						<label htmlFor="ask-live-question" className="sr-only">
							Customer question
						</label>
						<input
							id="ask-live-question"
							value={question}
							onChange={(e) => setQuestion(e.target.value)}
							placeholder={examples[0]}
							maxLength={300}
							disabled={loading}
							autoComplete="off"
							className="h-10 w-full min-w-0 bg-transparent px-2.5 text-[0.9375rem] text-gray-950 outline-none placeholder:text-gray-400 disabled:text-gray-500 sm:flex-1 dark:text-gray-100 dark:placeholder:text-gray-500"
						/>
						<button
							type="submit"
							disabled={loading || !question.trim()}
							className={buttonClass(
								"primary",
								"md",
								"self-end tabular-nums sm:self-auto",
							)}
						>
							{loading ? (
								<Loader2
									className="animate-spin motion-reduce:animate-none"
									aria-hidden
								/>
							) : (
								<Sparkles aria-hidden />
							)}
							{loading ? `Asking ${elapsed}s` : "Ask ChatGPT"}
						</button>
					</form>
					<p className="mt-2.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
						Asked live through Olostep. An answer usually takes 15 to 60
						seconds.
					</p>

					<div className="mt-5 flex flex-wrap items-center gap-2">
						<span className="mr-1 text-[0.8125rem] text-gray-500 dark:text-gray-400">
							Or try
						</span>
						{examples.map((ex) => (
							<button
								key={ex}
								type="button"
								data-example
								disabled={loading}
								onClick={() => void ask(ex)}
								className={cn(
									"min-h-8 rounded-xl bg-stone-50 px-3 py-1.5 text-left sm:rounded-full text-[0.8125rem] leading-snug text-gray-700 ring-1 ring-stone-200 transition-colors duration-150 ring-inset hover:bg-stone-100 hover:text-gray-950 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10 dark:hover:bg-white/10 dark:hover:text-white",
									FOCUS,
								)}
							>
								{ex}
							</button>
						))}
					</div>
				</>
			)}

			{loading ? (
				<div
					className="mt-6 rounded-xl bg-stone-50 p-5 ring-1 ring-stone-200/70 ring-inset dark:bg-white/[0.03] dark:ring-white/10"
					aria-live="polite"
				>
					<div className="flex items-baseline justify-between gap-4">
						<p className="min-w-0 text-sm font-medium text-gray-950 dark:text-gray-100">
							ChatGPT is answering
						</p>
						<p className="shrink-0 text-xs text-gray-500 tabular-nums dark:text-gray-400">
							{elapsed}s
						</p>
					</div>
					<p
						className="mt-1 truncate text-sm text-gray-600 dark:text-gray-400"
						title={question}
					>
						{question}
					</p>
					<div className="mt-4 h-1 overflow-hidden rounded-full bg-stone-200 dark:bg-white/10">
						<div
							className="h-full rounded-full bg-gray-950 transition-[width] duration-1000 ease-linear motion-reduce:transition-none dark:bg-white"
							style={{ width: `${Math.max(4, progress * 100)}%` }}
						/>
					</div>
					<p className="mt-2.5 text-xs text-gray-500 dark:text-gray-400">
						Olostep is opening ChatGPT and asking your question. Usually 15 to
						60 seconds.
					</p>
				</div>
			) : null}

			{error ? (
				<div
					role="alert"
					className="mt-6 flex flex-col gap-3 rounded-xl bg-rose-50 p-4 ring-1 ring-rose-600/15 ring-inset sm:flex-row sm:items-center sm:justify-between dark:bg-rose-500/10 dark:ring-rose-400/20"
				>
					<div className="min-w-0 space-y-0.5">
						<p className="text-sm font-medium text-rose-800 dark:text-rose-300">
							ChatGPT did not answer this time
						</p>
						<p className="text-sm text-rose-700 dark:text-rose-300/80">
							{error}
						</p>
					</div>
					<button
						type="button"
						onClick={() => void ask(question)}
						disabled={!question.trim()}
						className={buttonClass(
							"secondary",
							"sm",
							"self-start sm:self-auto",
						)}
					>
						Ask again
					</button>
				</div>
			) : null}

			{result ? (
				<article className="mt-6 overflow-hidden rounded-xl bg-stone-50 ring-1 ring-stone-200/70 ring-inset dark:bg-white/[0.03] dark:ring-white/10">
					<div className="space-y-5 p-5 sm:p-6">
						<div className="flex justify-end pl-8 sm:pl-16">
							<p className="rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-[0.9375rem] leading-6 text-pretty text-gray-950 ring-1 ring-stone-200 ring-inset dark:bg-neutral-950 dark:text-gray-100 dark:ring-white/10">
								<span className="sr-only">You asked: </span>
								{result.question}
							</p>
						</div>
						<OutcomeHeading
							outcome={outcomeOf(result.verdict)}
							position={result.verdict.position}
							caption={`PICKED's verdict for ${business.name}`}
						/>
						{result.verdict.verdict ? (
							<p className="max-w-[64ch] text-[1.0625rem] leading-snug font-medium text-pretty text-gray-950 dark:text-gray-100">
								{result.verdict.verdict}
							</p>
						) : null}
					</div>

					<div className="grid border-t border-stone-200 lg:grid-cols-2 dark:border-white/10">
						<div className="min-w-0 space-y-6 p-5 sm:p-6">
							{result.verdict.competitors.length > 0 ? (
								<Fact
									label={
										result.verdict.recommended
											? "Also recommended"
											: "Recommended instead"
									}
								>
									<ChipList items={result.verdict.competitors} max={6} />
								</Fact>
							) : null}

							{result.searches.length > 0 ? (
								<Fact label="ChatGPT searched for">
									<SearchList searches={result.searches} />
								</Fact>
							) : null}

							{result.places.length > 0 ? (
								<Fact label="Map cards shown">
									<PlaceNames
										places={result.places}
										businessName={business.name}
									/>
								</Fact>
							) : null}

							<div>
								<button
									type="button"
									data-answer-toggle
									onClick={() => setShowAnswer((v) => !v)}
									className={buttonClass("secondary", "sm")}
									aria-expanded={showAnswer}
								>
									<ChevronDown
										className={cn(
											"text-gray-500 transition-transform motion-reduce:transition-none",
											showAnswer ? "rotate-0" : "-rotate-90",
										)}
										aria-hidden
									/>
									{showAnswer
										? "Hide ChatGPT's full answer"
										: "Read ChatGPT's full answer"}
								</button>
								{showAnswer ? <AnswerBody markdown={result.answer} /> : null}
							</div>
						</div>

						<div className="min-w-0 border-t border-stone-200 p-5 sm:p-6 lg:border-t-0 lg:border-l dark:border-white/10">
							<Fact
								label={
									<>
										Sources ChatGPT cited
										{result.sources.length > 0 ? (
											<span className="ml-1.5 font-normal tabular-nums">
												{result.sources.length}
											</span>
										) : null}
									</>
								}
							>
								<SourceList sources={result.sources} shown={5} />
							</Fact>
						</div>
					</div>

					<div className="flex flex-col gap-1 border-t border-stone-200 px-5 py-3 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 dark:border-white/10 dark:text-gray-400">
						<p>Asked live from {result.country} through Olostep</p>
						{result.olostepId ? (
							<p className="font-mono text-[11px] break-all">
								{result.olostepId}
							</p>
						) : null}
					</div>
				</article>
			) : null}
		</Section>
	);
}
