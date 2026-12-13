"use client";

import { Page, PageIntro, Section, Verdict } from "@/components/picked/primitives";
import { usePickedRunStatus } from "@/components/picked/scan-controls";
import { useSafeSearchParams } from "@/lib/navigation/use-safe-search-params";
import type { PickedSessionUser } from "@/lib/picked/local-auth";
import type { PickedBusiness, PickedPersona, PickedQuery } from "@/lib/picked/types";
import { Button, Checkbox, Input, Label, Textarea, toast } from "@picked/ui";
import { cn } from "@picked/utils";
import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const FIELD =
	"h-10 rounded-lg border-gray-200 bg-white px-3.5 text-sm shadow-none focus-visible:border-gray-900 dark:border-white/15 dark:bg-neutral-950";

const ENGINES = [
	{ id: "chatgpt", label: "ChatGPT", hint: "Guest / Olostep parser" },
	{ id: "gemini", label: "Gemini", hint: "Olostep batch parser" },
	{ id: "perplexity", label: "Perplexity", hint: "Olostep / browser fallback" },
];

export function OnboardingClient({
	initialBusiness,
	initialPersona,
	initialQueries,
	sessionUser,
}: {
	initialBusiness: PickedBusiness;
	initialPersona: PickedPersona | null;
	initialQueries: PickedQuery[];
	sessionUser: PickedSessionUser | null;
}) {
	const searchParams = useSafeSearchParams();
	const prefillName = searchParams.get("prefillName") || sessionUser?.businessName || "";
	const prefillUrl = searchParams.get("prefillUrl") || sessionUser?.websiteUrl || "";
	const prefillCity = searchParams.get("prefillCity") || sessionUser?.city || "";

	const isPrefilledNew = Boolean(prefillName || prefillUrl) || initialBusiness.id === "unconfigured";

	const [step, setStep] = useState<1 | 2 | 3>(1);
	const [name, setName] = useState(
		prefillName || (initialBusiness.id === "unconfigured" ? "" : initialBusiness.name),
	);
	const [websiteUrl, setWebsiteUrl] = useState(prefillUrl || initialBusiness.websiteUrl);
	const [category, setCategory] = useState(isPrefilledNew ? "Local business" : initialBusiness.category);
	const [neighborhood, setNeighborhood] = useState(isPrefilledNew ? "" : (initialBusiness.neighborhood ?? ""));
	const [city, setCity] = useState(prefillCity || initialBusiness.city || "Lahore");
	const [competitorsText, setCompetitorsText] = useState(
		isPrefilledNew ? "" : initialBusiness.competitors.join(", "),
	);

	const [personaName, setPersonaName] = useState(
		isPrefilledNew ? "Budget-conscious local buyer" : (initialPersona?.name ?? "Budget-conscious customer"),
	);
	const [personaObjective, setPersonaObjective] = useState(
		isPrefilledNew
			? "Check offerings, pricing, hours, and how to book or order online without hitting blockers."
			: (initialPersona?.objective ?? ""),
	);
	const [queriesText, setQueriesText] = useState(
		isPrefilledNew ? "" : initialQueries.map((q) => q.text).join("\n"),
	);
	const [selectedEngines, setSelectedEngines] = useState<string[]>(["chatgpt", "gemini", "perplexity"]);
	const [generating, setGenerating] = useState(false);
	const [saving, setSaving] = useState(false);

	const { status, startScan } = usePickedRunStatus();

	const handleGenerateQueries = async () => {
		if (!name.trim() || !city.trim()) {
			toast.error("Enter a business name and city first.");
			return;
		}
		setGenerating(true);
		try {
			const res = await fetch("/api/picked/setup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "generateQueries",
					business: {
						name: name.trim(),
						websiteUrl: websiteUrl.trim() || "https://example.com",
						category: category.trim() || "Local business",
						neighborhood: neighborhood.trim(),
						city: city.trim(),
						competitors: competitorsText
							.split(",")
							.map((c) => c.trim())
							.filter(Boolean),
					},
				}),
			});
			const data = (await res.json()) as { queries?: Array<{ text: string }>; error?: string };
			if (!res.ok) throw new Error(data.error || "Could not draft questions");
			if (data.queries?.length) {
				setQueriesText(data.queries.map((q) => q.text).join("\n"));
				toast.success(`Drafted ${data.queries.length} realistic buyer questions.`);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Question generation failed");
		} finally {
			setGenerating(false);
		}
	};

	const handleSaveAndScan = async () => {
		if (!name.trim() || !websiteUrl.trim()) {
			toast.error("Business name and website URL are required.");
			setStep(1);
			return;
		}
		const lines = queriesText
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);
		if (lines.length === 0) {
			toast.error("Add or generate at least one customer question first.");
			return;
		}

		setSaving(true);
		try {
			const normalizedUrl = /^https?:\/\//i.test(websiteUrl.trim())
				? websiteUrl.trim()
				: `https://${websiteUrl.trim()}`;

			const saveRes = await fetch("/api/picked/setup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "save",
					business: {
						name: name.trim(),
						websiteUrl: normalizedUrl,
						category: category.trim() || "Local business",
						neighborhood: neighborhood.trim(),
						city: city.trim() || "Lahore",
						competitors: competitorsText
							.split(",")
							.map((c) => c.trim())
							.filter(Boolean),
					},
					persona: {
						name: personaName.trim() || "Local customer",
						objective: personaObjective.trim() || "Find pricing, hours, and ordering options.",
						constraints: [city.trim(), neighborhood.trim()].filter(Boolean),
					},
					queries: lines.map((text, idx) => ({
						id: `q-0${idx + 1}`,
						text,
						category: "recommendation",
					})),
				}),
			});
			const saveData = (await saveRes.json()) as { error?: string };
			if (!saveRes.ok) throw new Error(saveData.error || "Failed to save business setup");

			const started = await startScan({ providers: selectedEngines });
			if (started) {
				setStep(3);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Could not start audit");
		} finally {
			setSaving(false);
		}
	};

	const toggleEngine = (id: string) => {
		setSelectedEngines((prev) =>
			prev.includes(id) ? (prev.length > 1 ? prev.filter((e) => e !== id) : prev) : [...prev, id],
		);
	};

	return (
		<Page>
			<PageIntro
				title={sessionUser ? `Set up an audit, ${sessionUser.name.split(" ")[0]}` : "Set up a new business audit"}
				summary="Enter your business details, pick local buyer questions, and launch the full Olostep + Browser Use discovery scan."
				actions={
					<Link
						href="/overview"
						className="inline-flex h-9 items-center rounded-md border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-800 hover:bg-stone-100 dark:border-white/15 dark:bg-neutral-900 dark:text-gray-200"
					>
						Back to dashboard
					</Link>
				}
			/>

			{/* Compact Step Indicator */}
			<nav aria-label="Onboarding steps" className="flex flex-wrap items-center gap-3 text-sm">
				{[
					{ num: 1, label: "Business & competitors" },
					{ num: 2, label: "Buyer questions & scan" },
					{ num: 3, label: "Live pipeline run" },
				].map((item) => {
					const active = step === item.num;
					const done = step > item.num;
					return (
						<button
							key={item.num}
							type="button"
							disabled={item.num === 3 && !status?.running && step < 3}
							onClick={() => item.num <= 2 && setStep(item.num as 1 | 2)}
							className={cn(
								"inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-medium transition-colors",
								active
									? "bg-gray-950 text-white dark:bg-white dark:text-gray-950"
									: done
										? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300"
										: "bg-white text-gray-500 ring-1 ring-gray-200 dark:bg-neutral-900 dark:text-gray-400 dark:ring-white/10",
							)}
						>
							{done ? <Check className="size-3.5" aria-hidden /> : <span className="tabular-nums">{item.num}</span>}
							<span>{item.label}</span>
						</button>
					);
				})}
			</nav>

			{step === 1 ? (
				<Section
					title="Tell PICKED about the business"
					description="PICKED uses your category, neighborhood, and competitors to check whether AI assistants recommend you or send diners elsewhere."
				>
					<div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="onb-name" className="text-sm font-medium">
								Business name
							</Label>
							<Input
								id="onb-name"
								placeholder="e.g. SMASH"
								value={name}
								onChange={(e) => setName(e.target.value)}
								className={FIELD}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="onb-url" className="text-sm font-medium">
								Website URL
							</Label>
							<Input
								id="onb-url"
								placeholder="https://yourbusiness.pk"
								value={websiteUrl}
								onChange={(e) => setWebsiteUrl(e.target.value)}
								className={FIELD}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="onb-cat" className="text-sm font-medium">
								Category
							</Label>
							<Input
								id="onb-cat"
								placeholder="Smash burger restaurant"
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								className={FIELD}
							/>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="onb-hood" className="text-sm font-medium">
									Neighborhood
								</Label>
								<Input
									id="onb-hood"
									placeholder="Gulberg"
									value={neighborhood}
									onChange={(e) => setNeighborhood(e.target.value)}
									className={FIELD}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="onb-city" className="text-sm font-medium">
									City
								</Label>
								<Input
									id="onb-city"
									placeholder="Lahore"
									value={city}
									onChange={(e) => setCity(e.target.value)}
									className={FIELD}
								/>
							</div>
						</div>
						<div className="space-y-2 sm:col-span-2">
							<Label htmlFor="onb-comp" className="text-sm font-medium">
								Local competitors (comma-separated)
							</Label>
							<Input
								id="onb-comp"
								placeholder="Zoro Burger, MEG, Brim Burgers, Daily Deli Co."
								value={competitorsText}
								onChange={(e) => setCompetitorsText(e.target.value)}
								className={FIELD}
							/>
						</div>
					</div>

					<div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5 dark:border-white/10">
						<p className="text-xs text-gray-500 dark:text-gray-400">
							Next: review the 6 customer questions PICKED will ask ChatGPT, Gemini, and Perplexity.
						</p>
						<Button
							type="button"
							onClick={() => {
								if (!name.trim() || !websiteUrl.trim()) {
									toast.error("Enter a business name and website URL first.");
									return;
								}
								setStep(2);
							}}
							className="h-10 gap-2 rounded-lg bg-gray-950 px-5 text-sm font-medium text-white hover:bg-gray-800 dark:bg-white dark:text-gray-950"
						>
							Continue to buyer questions
							<ArrowRight className="size-4" aria-hidden />
						</Button>
					</div>
				</Section>
			) : null}

			{step === 2 ? (
				<Section
					title="Buyer questions & live scan setup"
					description={`Generate realistic local buyer prompts for ${name || "your business"} and configure what the observer-only Browser Use customer checks on your website.`}
				>
					<div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
						<div className="space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<Label htmlFor="onb-queries" className="text-sm font-medium">
									Questions customers ask AI (one per line)
								</Label>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={generating}
									onClick={() => void handleGenerateQueries()}
									className="h-8 gap-1.5 rounded-md border-gray-200 text-xs shadow-none"
								>
									{generating ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
									Generate with AI
								</Button>
							</div>
							<Textarea
								id="onb-queries"
								rows={8}
								placeholder={`Best ${category.toLowerCase()} in ${city}?\nAffordable options near ${neighborhood || city}?\nCompare ${name} with competitors...`}
								value={queriesText}
								onChange={(e) => setQueriesText(e.target.value)}
								className="rounded-lg border-gray-200 bg-white text-sm leading-relaxed dark:border-white/15 dark:bg-neutral-950"
							/>
						</div>

						<div className="space-y-6">
							<div className="space-y-2">
								<Label htmlFor="onb-persona" className="text-sm font-medium">
									Website shopper persona
								</Label>
								<Input
									id="onb-persona"
									value={personaName}
									onChange={(e) => setPersonaName(e.target.value)}
									className={FIELD}
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="onb-obj" className="text-sm font-medium">
									Shopper goal (observer-only Browser Use task)
								</Label>
								<Textarea
									id="onb-obj"
									rows={3}
									value={personaObjective}
									onChange={(e) => setPersonaObjective(e.target.value)}
									className="rounded-lg border-gray-200 bg-white text-sm leading-relaxed dark:border-white/15 dark:bg-neutral-950"
								/>
							</div>

							<div className="space-y-2.5">
								<p className="text-sm font-medium text-gray-900 dark:text-gray-100">AI assistants to test</p>
								<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
									{ENGINES.map((e) => {
										const checked = selectedEngines.includes(e.id);
										return (
											<label
												key={e.id}
												className={cn(
													"flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition-colors",
													checked
														? "border-gray-900 bg-stone-50 dark:border-white/40 dark:bg-white/5"
														: "border-gray-200 bg-white dark:border-white/10 dark:bg-neutral-950",
												)}
											>
												<Checkbox
													checked={checked}
													onCheckedChange={() => toggleEngine(e.id)}
													className="mt-0.5"
												/>
												<span className="min-w-0">
													<span className="block font-medium text-gray-950 dark:text-gray-50">{e.label}</span>
													<span className="block text-xs text-gray-500">{e.hint}</span>
												</span>
											</label>
										);
									})}
								</div>
							</div>
						</div>
					</div>

					<div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5 dark:border-white/10">
						<Button
							type="button"
							variant="outline"
							onClick={() => setStep(1)}
							className="h-10 rounded-lg border-gray-200 px-4 text-sm"
						>
							Back
						</Button>
						<Button
							type="button"
							disabled={saving || Boolean(status?.running)}
							onClick={() => void handleSaveAndScan()}
							className="h-10 gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500"
						>
							{saving ? <Loader2 className="size-4 animate-spin" /> : null}
							Save &amp; run AI discovery scan
						</Button>
					</div>
				</Section>
			) : null}

			{step === 3 ? (
				<Section
					title={`Running scan for ${name}`}
					description="PICKED is asking AI assistants, calling Olostep to trace cited sources, simulating your shopper persona on your website, and rebuilding the Fix Kit."
					action={
						<Verdict tone={status?.error ? "bad" : status?.running ? "warn" : "good"}>
							{status?.error ? "Failed" : status?.running ? `Running ${status.stage ?? ""}` : "Complete"}
						</Verdict>
					}
				>
					<div className="space-y-4">
						{status?.error ? (
							<p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
								{status.error}
							</p>
						) : null}

						<ul className="divide-y divide-gray-100 dark:divide-white/10">
							{(status?.stageChecks ?? []).map((chk) => (
								<li key={chk.stage} className="flex items-center justify-between gap-4 py-3 text-sm">
									<span className="font-medium text-gray-900 dark:text-gray-100">{chk.stage}</span>
									<span className="text-gray-500">{chk.passed ? "Verified" : "Pending"}</span>
								</li>
							))}
						</ul>

						{status?.log?.length ? (
							<pre className="max-h-56 overflow-y-auto rounded-xl bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-200">
								{status.log.slice(-30).join("\n")}
							</pre>
						) : null}

						<div className="flex flex-wrap items-center justify-end gap-3 pt-2">
							<Link
								href="/overview"
								className="inline-flex h-10 items-center gap-2 rounded-lg bg-gray-950 px-5 text-sm font-medium text-white hover:bg-gray-800 dark:bg-white dark:text-gray-950"
							>
								Open Overview dashboard
								<ArrowRight className="size-4" aria-hidden />
							</Link>
						</div>
					</div>
				</Section>
			) : null}
		</Page>
	);
}
