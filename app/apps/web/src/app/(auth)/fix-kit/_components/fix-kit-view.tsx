import {
	EnginePanel,
	Page,
	PageIntro,
	Provenance,
	Section,
	SourceLink,
	Verdict,
	buttonClass,
	domainOf,
} from "@/components/picked/primitives";
import type { Tone } from "@/components/picked/primitives";
import { withWorkspaceBase } from "@/lib/picked/routes";
import type {
	PickedActionItem,
	PickedBundle,
	PickedFixKit,
	PickedFixKitFile,
	PickedFixKitMenuItem,
} from "@/lib/picked/types";
import { cn } from "@picked/utils";
import {
	ArrowUpRight,
	ChevronDown,
	Download,
	FileCode2,
	FileJson,
	FileText,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyButton, DownloadAll, FileItem, FixKitFiles } from "./file-actions";
import type { KitFile } from "./file-actions";

/** The pipeline also marks items whose listed price is the smallest size ("from Rs. 855"). */
type MenuItem = PickedFixKitMenuItem & { priceFrom?: boolean };

const MIME: Record<PickedFixKitFile["language"], string> = {
	json: "application/ld+json",
	markdown: "text/plain",
	html: "text/html",
};

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-950 dark:focus-visible:outline-white";

const SUMMARY_ROW = `flex cursor-pointer list-none items-center justify-between gap-4 rounded-md ${FOCUS} [&::-webkit-details-marker]:hidden`;

/** Hairline list used for every list of rows on this page. */
const ROWS =
	"divide-y divide-stone-200 border-t border-stone-200 dark:divide-white/10 dark:border-white/10";

function count(n: number): string {
	return n.toLocaleString("en-US");
}

function plural(n: number, one: string, many = `${one}s`): string {
	return `${count(n)} ${n === 1 ? one : many}`;
}

function formatDay(iso?: string): string | null {
	if (!iso) return null;
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return null;
	return date.toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
}

function formatBytes(bytes: number): string {
	return bytes < 1024
		? `${bytes} B`
		: `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function byteSize(text: string): number {
	return new TextEncoder().encode(text).length;
}

/** "/product/fit-sheikh": the path of a page, for rows already grouped under their site. */
function pathLabel(url: string): string {
	try {
		const path = new URL(url).pathname.replace(/\/$/, "");
		return path || domainOf(url);
	} catch {
		return url;
	}
}

/** One key per page, so "www." and a trailing slash do not count the same page twice. */
function pageKey(url: string): string {
	try {
		const u = new URL(url);
		return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
	} catch {
		return url;
	}
}

/** Currency label read from the JSON-LD the pipeline built ("Rs." for PKR). */
function currencyLabel(files: PickedFixKitFile[]): string {
	for (const file of files) {
		const match = /"priceCurrency"\s*:\s*"([A-Z]{3})"/.exec(file.content);
		if (match?.[1]) return match[1] === "PKR" ? "Rs." : match[1];
	}
	return "Rs.";
}

function money(currency: string, value: number): string {
	return `${currency} ${count(value)}`;
}

function itemPrice(item: MenuItem, currency: string): string | null {
	if (item.price == null) return null;
	return `${item.priceFrom ? "from " : ""}${money(currency, item.price)}`;
}

function priceRange(items: MenuItem[], currency: string): string | null {
	const prices = items
		.map((i) => i.price)
		.filter((p): p is number => typeof p === "number");
	if (prices.length === 0) return null;
	const low = Math.min(...prices);
	const high = Math.max(...prices);
	return low === high
		? money(currency, low)
		: `${money(currency, low)} to ${count(high)}`;
}

function intro(kit: PickedFixKit, itemCount: number, fixCount: number): string {
	const files = kit.files.length;
	const ready =
		files === 0
			? ""
			: ` ${files === 1 ? "A ready file puts" : `${files} ready files put`} your ${count(itemCount)}-item menu and prices where AI can read them.`;
	if (fixCount > 0)
		return `${plural(fixCount, "fix", "fixes")}, most important first.${ready}`;
	return ready.trim() || `Olostep read your menu on ${kit.source.domain}.`;
}

/** Sets code-like bits ("<head>", URLs) inside a plain instruction in monospace. */
function Instruction({ text }: { text: string }) {
	const parts = text.split(/(<[^>]+>|https?:\/\/[^\s]*[^\s.,;:)])/g);
	return (
		<>
			{parts.map((part, i) =>
				i % 2 === 1 ? (
					<code
						key={`${i}-${part}`}
						className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[13px] break-all text-gray-800 dark:bg-white/10 dark:text-gray-200"
					>
						{part}
					</code>
				) : (
					part
				),
			)}
		</>
	);
}

function Chevron() {
	return (
		<ChevronDown
			className="size-4 shrink-0 text-gray-500 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none dark:text-gray-400"
			aria-hidden
		/>
	);
}

/** Rounded tag without a dot, so it never reads as a second status next to the priority. */
function Tag({
	tone,
	children,
}: { tone: "good" | "neutral"; children: ReactNode }) {
	return (
		<span
			className={cn(
				"inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
				tone === "good"
					? "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20"
					: "bg-stone-50 text-gray-700 ring-stone-300/70 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10",
			)}
		>
			{children}
		</span>
	);
}

type Crawl = NonNullable<PickedFixKit["ownSite"]["crawl"]>;

/** What Olostep's crawler could reach from the homepage, in the owner's words. */
function crawlSentence(crawl: Crawl, productPages: number): string {
	const start =
		"Olostep's crawler started at your homepage the way an AI crawler does.";
	if (crawl.pagesCrawled <= 1) {
		const found =
			crawl.pagesRead === 0
				? "It could not read your homepage"
				: "It found no links to your menu";
		const reach =
			productPages > 0
				? `, so it never reached your ${plural(productPages, "product page")}`
				: "";
		return `${start} ${found}${reach}.`;
	}
	const priced = crawl.pagesWithPrices;
	const show =
		priced === 0
			? "none show"
			: `${count(priced)} ${priced === 1 ? "shows" : "show"}`;
	return `Olostep crawled ${plural(crawl.pagesCrawled, "page")} from your homepage the way an AI crawler does; ${show} a price.`;
}

/** "Neither shows a price": the product-page check in plain words. */
function productPagesSentence(
	checked: number,
	withPrices: number,
	productPages: number,
): string {
	if (checked === 0) return "Olostep could not open any of your product pages.";
	const opened =
		productPages > checked
			? `Olostep opened ${count(checked)} of your ${plural(productPages, "product page")}.`
			: `Olostep opened ${plural(checked, "product page")}.`;
	let result: string;
	if (withPrices === 0) {
		result =
			checked === 1
				? "It shows no price."
				: checked === 2
					? "Neither shows a price."
					: "None shows a price.";
	} else if (withPrices === checked) {
		result =
			checked === 1
				? "It shows a price."
				: checked === 2
					? "Both show a price."
					: "All of them show a price.";
	} else {
		result = `Only ${count(withPrices)} ${withPrices === 1 ? "shows" : "show"} a price.`;
	}
	return `${opened} ${result}`;
}

function PriceVerdict({ prices, error }: { prices: number; error?: string }) {
	if (error) return <Verdict tone="warn">Could not read</Verdict>;
	if (prices === 0) return <Verdict tone="bad">No price</Verdict>;
	return <Verdict tone="good">{plural(prices, "price")}</Verdict>;
}

type PageRead = { url: string; prices: number; error?: string };

/** One page Olostep read: the link and whether it shows a price. */
function EvidenceRow({ url, prices, error }: PageRead) {
	return (
		<li className="flex min-h-12 items-center justify-between gap-4 py-2.5">
			<SourceLink
				url={url}
				label={pathLabel(url)}
				className="min-w-0 text-[13px]"
			/>
			<span className="shrink-0" title={error}>
				<PriceVerdict prices={prices} error={error} />
			</span>
		</li>
	);
}

/** One figure in the "what AI sees" comparison: big number on top, label under it. */
function Figure({
	label,
	value,
	tone = "neutral",
}: { label: string; value: string; tone?: Tone }) {
	return (
		<div className="flex min-w-0 flex-col-reverse justify-end gap-1.5">
			<dt className="text-[13px] leading-snug text-gray-500 dark:text-gray-400">
				{label}
			</dt>
			<dd
				className={cn(
					"font-display text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[2rem]",
					tone === "good" && "text-emerald-700 dark:text-emerald-400",
					tone === "bad" && "text-rose-700 dark:text-rose-400",
					tone === "warn" && "text-amber-700 dark:text-amber-400",
					tone === "neutral" && "text-gray-950 dark:text-gray-50",
				)}
			>
				{value}
			</dd>
		</div>
	);
}

const FIGURES =
	"mt-5 grid grid-cols-3 divide-x divide-stone-200 dark:divide-white/10 [&>*]:px-3 sm:[&>*]:px-5 [&>*:first-child]:pl-0 [&>*:last-child]:pr-0";

function SideHead({ title, link }: { title: ReactNode; link: ReactNode }) {
	return (
		<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
			<h3 className="text-[15px] font-semibold tracking-[-0.01em] text-gray-950 dark:text-gray-50">
				{title}
			</h3>
			{link}
		</div>
	);
}

/** Website versus delivery listing: the same menu, readable in one place and not the other. */
function WhatAISees({
	kit,
	ownUrl,
	ownDomain,
	itemCount,
	sectionCount,
	priced,
	linked,
	checkedDay,
}: {
	kit: PickedFixKit;
	ownUrl: string;
	ownDomain: string;
	itemCount: number;
	sectionCount: number;
	priced: number;
	linked: number;
	checkedDay: string | null;
}) {
	const { ownSite, source } = kit;
	const crawl = ownSite.crawl ?? null;

	// Every website page Olostep read, product pages first, each page once.
	const pages = new Map<string, PageRead>();
	for (const c of ownSite.checks)
		pages.set(pageKey(c.url), {
			url: c.url,
			prices: c.pricesVisible,
			error: c.error,
		});
	for (const p of crawl?.pages ?? []) {
		const key = pageKey(p.url);
		if (!pages.has(key))
			pages.set(key, { url: p.url, prices: p.pricesVisible, error: p.error });
	}
	const read = [...pages.values()];
	const readable = read.filter((p) => !p.error);
	const sitePrices = readable.reduce((n, p) => n + p.prices, 0);
	const siteTone: Tone =
		readable.length === 0
			? "neutral"
			: sitePrices === 0
				? "bad"
				: sitePrices < priced
					? "warn"
					: "good";
	const shown = read.slice(0, 5);
	const rest = read.slice(5);

	const rating =
		source.rating != null
			? `Rated ${source.rating} from ${source.reviews != null ? `${count(source.reviews)}+ ratings` : "its ratings"}.`
			: "";
	const linkedSentence =
		linked > 0
			? ` ${plural(linked, "item")} ${linked === 1 ? "links" : "link"} to your own product pages.`
			: "";

	return (
		<Section
			title="What AI sees today"
			description={`Olostep mapped ${plural(ownSite.pagesMapped, "page")} on ${ownDomain} and read your ${source.domain} listing the way an AI assistant does.`}
			padded={false}
		>
			<div className="grid border-t border-stone-200 lg:grid-cols-2 lg:divide-x lg:divide-stone-200 dark:border-white/10 dark:lg:divide-white/10">
				<div className="min-w-0 px-6 py-6 sm:px-8 sm:py-7">
					<SideHead
						title="Your website"
						link={
							<SourceLink
								url={ownUrl}
								label={ownDomain}
								className="text-[13px]"
							/>
						}
					/>
					<dl className={FIGURES}>
						<Figure label="Product pages" value={count(ownSite.productPages)} />
						{crawl ? (
							<Figure
								label="Pages AI can read"
								value={count(crawl.pagesRead)}
								tone={
									crawl.pagesRead === 0 ||
									(crawl.pagesCrawled <= 1 && ownSite.productPages > 0)
										? "bad"
										: "neutral"
								}
							/>
						) : (
							<Figure
								label="Pages Olostep opened"
								value={count(ownSite.productPagesChecked)}
							/>
						)}
						<Figure
							label="Prices shown"
							value={readable.length ? count(sitePrices) : "Unknown"}
							tone={siteTone}
						/>
					</dl>
					<p className="mt-5 max-w-[62ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
						{productPagesSentence(
							ownSite.productPagesChecked,
							ownSite.productPagesWithPrices,
							ownSite.productPages,
						)}
						{crawl ? ` ${crawlSentence(crawl, ownSite.productPages)}` : ""}
					</p>
					{shown.length > 0 ? (
						<ul className={`mt-4 ${ROWS}`}>
							{shown.map((p) => (
								<EvidenceRow key={p.url} {...p} />
							))}
						</ul>
					) : null}
					{rest.length > 0 ? (
						<details className="group border-t border-stone-200 dark:border-white/10">
							<summary
								className={`${SUMMARY_ROW} min-h-11 py-2 text-[13px] font-medium text-gray-700 dark:text-gray-300`}
							>
								<span>Show {plural(rest.length, "more page")}</span>
								<Chevron />
							</summary>
							<ul className={ROWS}>
								{rest.map((p) => (
									<EvidenceRow key={p.url} {...p} />
								))}
							</ul>
						</details>
					) : null}
				</div>

				<div className="min-w-0 border-t border-stone-200 px-6 py-6 sm:px-8 sm:py-7 lg:border-t-0 dark:border-white/10">
					<SideHead
						title={`Your ${source.domain} listing`}
						link={
							<SourceLink
								url={source.url}
								label="Open listing"
								className="text-[13px]"
							/>
						}
					/>
					<dl className={FIGURES}>
						<Figure label="Menu items" value={count(itemCount)} />
						<Figure label="Menu sections" value={count(sectionCount)} />
						<Figure
							label="Prices shown"
							value={count(priced)}
							tone={priced > 0 ? "good" : "bad"}
						/>
					</dl>
					{rating || linkedSentence ? (
						<p className="mt-5 max-w-[62ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
							{`${rating}${linkedSentence}`.trim()}
						</p>
					) : null}
					<ul className={`mt-4 ${ROWS}`}>
						<EvidenceRow url={source.url} prices={priced} />
					</ul>
				</div>
			</div>
			<div className="border-t border-stone-200 px-6 py-4 sm:px-8 dark:border-white/10">
				<Provenance>
					Read by Olostep{checkedDay ? ` on ${checkedDay}` : ""}
				</Provenance>
			</div>
		</Section>
	);
}

const PRIORITY: Record<
	PickedActionItem["priority"],
	{ tone: Tone; label: string }
> = {
	critical: { tone: "bad", label: "Critical" },
	high: { tone: "warn", label: "High" },
	medium: { tone: "neutral", label: "Medium" },
};

/** The ranked fixes, most important first. The first one links down to the ready files. */
function FixList({
	actions,
	fileCount,
}: { actions: PickedActionItem[]; fileCount: number }) {
	return (
		<Section
			title="Fix these first"
			description="In order of importance, with what PICKED saw and where."
			padded={false}
		>
			<ol className={ROWS}>
				{actions.map((action, i) => {
					const priority = PRIORITY[action.priority] ?? PRIORITY.medium;
					const sources = [
						...new Set(action.evidence.map((e) => e.sourceUrl).filter(Boolean)),
					];
					const cta =
						i === 0 && fileCount > 0 ? (
							<a href="#files" className={buttonClass("primary", "md")}>
								{fileCount === 1
									? "Get the ready file"
									: `Get the ${fileCount} ready files`}
							</a>
						) : action.selfServeUrl ? (
							<a
								href={action.selfServeUrl}
								target="_blank"
								rel="noreferrer"
								className={buttonClass("secondary", "md")}
							>
								Open your {domainOf(action.selfServeUrl)} listing
								<ArrowUpRight aria-hidden className="text-gray-500" />
							</a>
						) : null;
					return (
						<li
							key={action.id}
							className="flex gap-4 px-6 py-6 sm:gap-5 sm:px-8 sm:py-7"
						>
							<span
								aria-hidden
								className="flex size-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold text-gray-950 tabular-nums dark:bg-white/10 dark:text-gray-50"
							>
								{i + 1}
							</span>
							<div className="flex min-w-0 flex-1 flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
								<div className="min-w-0 max-w-[70ch]">
									<h3 className="pt-1 text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em] text-pretty text-gray-950 dark:text-gray-50">
										<span className="sr-only">Fix {i + 1}: </span>
										{action.title}
									</h3>
									<div className="mt-2.5 flex flex-wrap items-center gap-2">
										<Verdict tone={priority.tone}>
											<span className="sr-only">Priority: </span>
											{priority.label}
										</Verdict>
										<Tag tone={action.noDeveloper ? "good" : "neutral"}>
											{action.noDeveloper
												? "No developer needed"
												: "Needs your developer"}
										</Tag>
									</div>
									<p className="mt-3 text-[0.9375rem] leading-relaxed text-pretty text-gray-600 dark:text-gray-400">
										{action.reason}
									</p>
									{action.expectedImpact || sources.length > 0 ? (
										<dl className="mt-4 space-y-2 text-sm leading-relaxed">
											{action.expectedImpact ? (
												<div className="sm:flex sm:gap-4">
													<dt className="shrink-0 text-gray-500 sm:w-32 dark:text-gray-400">
														What it changes
													</dt>
													<dd className="text-gray-900 dark:text-gray-100">
														{action.expectedImpact}
													</dd>
												</div>
											) : null}
											{sources.length > 0 ? (
												<div className="sm:flex sm:gap-4">
													<dt className="shrink-0 text-gray-500 sm:w-32 dark:text-gray-400">
														Seen on
													</dt>
													<dd className="flex flex-wrap gap-x-4 gap-y-1">
														{sources.map((url) => (
															<SourceLink
																key={url}
																url={url}
																className="min-h-8 text-sm sm:min-h-0"
															/>
														))}
													</dd>
												</div>
											) : null}
										</dl>
									) : null}
								</div>
								{cta ? <div className="shrink-0">{cta}</div> : null}
							</div>
						</li>
					);
				})}
			</ol>
		</Section>
	);
}

function QuickWins({ wins }: { wins: NonNullable<PickedFixKit["quickWins"]> }) {
	return (
		<Section
			title="Do these yourself, no developer needed"
			description="Small changes you can make from your phone, on listings AI already reads."
			padded={false}
		>
			<ul className={ROWS}>
				{wins.map((win) => (
					<li
						key={win.id}
						className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8 sm:px-8"
					>
						<div className="min-w-0 space-y-1">
							<h3 className="text-[15px] font-semibold tracking-[-0.01em] text-gray-950 dark:text-gray-50">
								{win.title}
							</h3>
							<p className="max-w-[68ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
								{win.why}
							</p>
						</div>
						{win.url ? (
							<a
								href={win.url}
								target="_blank"
								rel="noreferrer"
								className={buttonClass("secondary", "sm", "w-fit")}
							>
								Open your {win.domain || domainOf(win.url)} listing
								<ArrowUpRight aria-hidden className="text-gray-500" />
							</a>
						) : null}
					</li>
				))}
			</ul>
		</Section>
	);
}

function FileIcon({ filename }: { filename: string }) {
	const props = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;
	if (/\.(jsonld|json)$/i.test(filename)) return <FileJson {...props} />;
	if (/\.html?$/i.test(filename)) return <FileCode2 {...props} />;
	return <FileText {...props} />;
}

function FileHead({ file }: { file: PickedFixKitFile }) {
	return (
		<div className="flex min-w-0 gap-4">
			<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-gray-600 ring-1 ring-stone-200/70 ring-inset dark:bg-white/10 dark:text-gray-300 dark:ring-white/10">
				<FileIcon filename={file.filename} />
			</span>
			<div className="min-w-0">
				<h3 className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-gray-950 dark:text-gray-50">
					{file.title}
				</h3>
				<p className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-[13px] text-gray-500 dark:text-gray-400">
					<code className="font-mono break-all text-gray-700 dark:text-gray-300">
						{file.filename}
					</code>
					<span className="tabular-nums">
						{formatBytes(byteSize(file.content))}
					</span>
				</p>
				<p className="mt-1.5 max-w-[64ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">
					{file.description}
				</p>
			</div>
		</div>
	);
}

/** The ready files as a small file browser: one row per file, a toolbar to download them all. */
function ReadyFiles({
	kit,
	ownDomain,
	hasMessage,
}: {
	kit: PickedFixKit;
	ownDomain: string;
	hasMessage: boolean;
}) {
	const total = kit.files.reduce((n, f) => n + byteSize(f.content), 0);
	const n = kit.files.length;
	const sendTo = hasMessage
		? ""
		: ` Download ${n === 1 ? "the file" : `the ${n} files`} and send them to whoever manages ${ownDomain}.`;
	return (
		<Section
			id="files"
			title="Your ready files"
			description={`Built from your ${kit.source.domain} listing. Once they are on ${ownDomain}, AI assistants can read every item and price.${sendTo}`}
			padded={false}
		>
			{n > 0 ? (
				<>
					<div className="flex items-center justify-between gap-4 border-t border-stone-200 bg-stone-50/70 px-6 py-2.5 sm:px-8 dark:border-white/10 dark:bg-white/[0.03]">
						<p className="text-[13px] text-gray-500 tabular-nums dark:text-gray-400">
							{plural(n, "file")}, {formatBytes(total)}
						</p>
						<DownloadAll />
					</div>
					<ul className={ROWS}>
						{kit.files.map((file) => (
							<FileItem
								key={file.id}
								id={file.id}
								head={<FileHead file={file} />}
								where={<Instruction text={file.whereToPut} />}
							/>
						))}
					</ul>
				</>
			) : (
				<p className="border-t border-stone-200 px-6 py-5 text-sm text-gray-500 sm:px-8 dark:border-white/10">
					The last run did not build any files. Run the pipeline again on Setup
					& monitoring to build them.
				</p>
			)}
			{kit.notes.length > 0 ? (
				<div className="border-t border-stone-200 px-6 py-5 sm:px-8 dark:border-white/10">
					<h3 className="text-sm font-semibold text-gray-950 dark:text-gray-100">
						Before you publish
					</h3>
					<ul className="mt-2 max-w-[75ch] list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-gray-600 marker:text-gray-400 dark:text-gray-400">
						{kit.notes.map((note) => (
							<li key={note}>{note}</li>
						))}
					</ul>
				</div>
			) : null}
		</Section>
	);
}

/** The WhatsApp message for whoever runs the website, shown as it will arrive. */
function DeveloperMessage({
	message,
	fileCount,
}: { message: string; fileCount: number }) {
	const files = fileCount === 1 ? "the file" : `the ${fileCount} files`;
	const whatsappHref = `https://wa.me/?text=${encodeURIComponent(message)}`;
	return (
		<Section
			title="Message for your developer"
			description={`Send this on WhatsApp, then send ${files} right after it. WhatsApp opens with the message written for you. Nothing is sent until you press send.`}
		>
			<div className="rounded-xl bg-stone-100/80 p-3 ring-1 ring-stone-200/70 ring-inset sm:p-5 dark:bg-white/[0.04] dark:ring-white/10">
				<p className="max-w-[38rem] rounded-2xl rounded-tl-md bg-white px-4 py-3.5 text-sm leading-[1.65] break-words whitespace-pre-wrap text-gray-950 ring-1 ring-stone-200/80 dark:bg-neutral-900 dark:text-gray-100 dark:ring-white/10">
					{message}
				</p>
			</div>
			<div className="mt-5 grid gap-2 sm:flex sm:flex-wrap sm:items-center">
				<a
					href={whatsappHref}
					target="_blank"
					rel="noreferrer"
					className={buttonClass("primary", "md")}
				>
					Open in WhatsApp
					<ArrowUpRight aria-hidden />
				</a>
				<CopyButton text={message} label="Copy message" size="md" />
				{fileCount > 0 ? <DownloadAll size="md" /> : null}
			</div>
		</Section>
	);
}

/** The one-page report the owner can open on a phone: download it, or preview it in a new tab. */
function OwnerReport() {
	return (
		<div className="flex flex-col items-start gap-2 lg:items-end">
			<div className="flex flex-wrap items-center gap-2">
				<a
					href="/api/picked/owner-report"
					download
					aria-label="Download the owner's report"
					className={buttonClass("secondary", "md")}
				>
					<Download aria-hidden className="text-gray-500" />
					<span className="sm:hidden">Download report</span>
					<span className="hidden sm:inline">Download the owner's report</span>
				</a>
				<a
					href="/api/picked/owner-report?view=1"
					target="_blank"
					rel="noreferrer"
					className={buttonClass("ghost", "md")}
					aria-label="Preview the owner's report (opens in a new tab)"
				>
					Preview
					<ArrowUpRight aria-hidden className="text-gray-500" />
				</a>
			</div>
			<p className="text-xs leading-relaxed text-gray-500 lg:text-right dark:text-gray-400">
				One page the owner can open on any phone. No login, no setup.
			</p>
		</div>
	);
}

function NoKit({ basePath = "" }: { basePath?: string }) {
	return (
		<Section
			title="Ready files are not built yet"
			description="The pipeline builds them: Olostep maps your website, reads your product pages and your delivery listing, then turns the menu into files you can publish. Run the pipeline on Setup & monitoring and they appear here."
		>
			<Link
				href={withWorkspaceBase(basePath, "/monitoring")}
				className={buttonClass("primary", "md")}
			>
				Go to Setup & monitoring
			</Link>
		</Section>
	);
}

function MenuSection({
	businessName,
	source,
	sections,
	items,
	linked,
	currency,
	sourceDay,
}: {
	businessName: string;
	source: PickedFixKit["source"];
	sections: PickedFixKit["menu"];
	items: MenuItem[];
	linked: number;
	currency: string;
	sourceDay: string | null;
}) {
	const overallRange = priceRange(items, currency);
	return (
		<Section padded={false}>
			<details className="group">
				<summary
					className={`${SUMMARY_ROW} min-h-11 rounded-2xl px-6 py-6 sm:px-8`}
				>
					<span className="min-w-0 space-y-1">
						<span className="block font-display text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50">
							All {count(items.length)} items and prices
						</span>
						<span className="block max-w-[68ch] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
							{`${businessName}'s own ${source.domain} listing, read by Olostep: ${plural(sections.length, "section")}${overallRange ? `, ${overallRange}` : ""}.`}
						</span>
					</span>
					<Chevron />
				</summary>
				<div className="border-t border-stone-200 px-6 pt-4 pb-6 sm:px-8 dark:border-white/10">
					{linked > 0 ? (
						<p className="text-sm text-gray-600 dark:text-gray-400">
							{plural(linked, "item")} linked to your own product pages
						</p>
					) : null}
					<div className="divide-y divide-stone-200 dark:divide-white/10">
						{sections.map((section) => {
							const range = priceRange(section.items, currency);
							return (
								<div key={section.section} className="py-4">
									<h3 className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
										<span className="text-sm font-semibold text-gray-950 dark:text-gray-50">
											{section.section}
										</span>
										<span className="text-[13px] font-normal text-gray-500 tabular-nums dark:text-gray-400">
											{range ? `${range}, ` : ""}
											{plural(section.items.length, "item")}
										</span>
									</h3>
									<ul className="mt-1 divide-y divide-stone-100 dark:divide-white/5">
										{section.items.map((item: MenuItem) => {
											const price = itemPrice(item, currency);
											return (
												<li
													key={`${item.name}-${item.url ?? ""}`}
													className="space-y-1 py-2.5"
												>
													<div className="flex items-baseline justify-between gap-4">
														<p className="min-w-0 text-sm text-gray-800 dark:text-gray-200">
															{item.name}
														</p>
														<span
															className={
																price
																	? "shrink-0 text-right text-sm font-medium whitespace-nowrap text-gray-950 tabular-nums dark:text-gray-100"
																	: "shrink-0 text-sm text-gray-500"
															}
														>
															{price ?? "No price"}
														</span>
													</div>
													{item.description || item.url ? (
														<div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
															{item.description ? (
																<p
																	className="line-clamp-1 max-w-[75ch] text-[13px] text-gray-500 dark:text-gray-400"
																	title={item.description}
																>
																	{item.description}
																</p>
															) : (
																<span />
															)}
															{item.url ? (
																<SourceLink
																	url={item.url}
																	label="Your page"
																	className="min-h-8 shrink-0 text-[13px] sm:min-h-0"
																/>
															) : null}
														</div>
													) : null}
												</li>
											);
										})}
									</ul>
								</div>
							);
						})}
					</div>
					<div className="mt-2">
						<Provenance>
							Read by Olostep /scrapes{sourceDay ? ` on ${sourceDay}` : ""}
						</Provenance>
					</div>
				</div>
			</details>
		</Section>
	);
}

export function FixKitView({
	bundle,
	basePath = "",
	isDemo = false,
}: {
	bundle: PickedBundle;
	basePath?: string;
	isDemo?: boolean;
}) {
	const actions = bundle.actions ?? [];
	const kit = bundle.fixKit;
	const fixList =
		actions.length > 0 ? (
			<FixList actions={actions} fileCount={kit?.files.length ?? 0} />
		) : null;

	if (!kit) {
		return (
			<Page>
				<PageIntro
					eyebrow={
						isDemo ? "SMASH demo · AI fix kit" : "AI fix kit & action plan"
					}
					title="What to fix"
					actions={<OwnerReport />}
					summary={
						actions.length > 0
							? `${plural(actions.length, "fix", "fixes")} to help AI pick ${bundle.business.name}, most important first.`
							: "Once the pipeline has run, this page lists what to fix first and gives you ready files that put your menu and prices where AI can read them."
					}
				/>
				{fixList}
				<NoKit basePath={basePath} />
			</Page>
		);
	}

	const { source, ownSite } = kit;
	const ownUrl = ownSite.url || bundle.business.websiteUrl;
	const ownDomain = domainOf(ownUrl);
	const currency = currencyLabel(kit.files);

	const sections = kit.menu.filter((s) => s.items.length > 0);
	const items: MenuItem[] = sections.flatMap((s) => s.items);
	const priced = items.filter((i) => i.price != null).length;
	const linked =
		ownSite.itemsLinkedToProductPages ?? items.filter((i) => i.url).length;

	const kitFiles: KitFile[] = kit.files.map((f) => ({
		id: f.id,
		filename: f.filename,
		content: f.content,
		mime: MIME[f.language] ?? "text/plain",
	}));
	const message = kit.developerMessage?.trim() || null;

	const checkedDay = formatDay(
		ownSite.crawl?.collectedAt ??
			ownSite.checks[ownSite.checks.length - 1]?.collectedAt ??
			kit.generatedAt,
	);
	const sourceDay = formatDay(kit.generatedAt);
	const quickWins = kit.quickWins ?? [];

	return (
		<Page>
			<PageIntro
				eyebrow={
					isDemo ? "SMASH demo · AI fix kit" : "AI fix kit & action plan"
				}
				title="What to fix"
				summary={intro(kit, items.length, actions.length)}
				actions={<OwnerReport />}
			/>

			<EnginePanel
				eyebrow="Olostep menu & schema builder"
				title={`${kit.files.length} publish-ready files built from ${count(items.length)} menu items`}
				description={`Olostep crawled ${ownDomain} and rescued priced menu items from ${source.domain} so AI crawlers can read every dish without JavaScript.`}
			/>

			{fixList}

			{quickWins.length > 0 ? <QuickWins wins={quickWins} /> : null}

			<WhatAISees
				kit={kit}
				ownUrl={ownUrl}
				ownDomain={ownDomain}
				itemCount={items.length}
				sectionCount={sections.length}
				priced={priced}
				linked={linked}
				checkedDay={checkedDay}
			/>

			<FixKitFiles files={kitFiles}>
				<ReadyFiles
					kit={kit}
					ownDomain={ownDomain}
					hasMessage={Boolean(message)}
				/>
				{message ? (
					<DeveloperMessage message={message} fileCount={kit.files.length} />
				) : null}
			</FixKitFiles>

			<MenuSection
				businessName={bundle.business.name}
				source={source}
				sections={sections}
				items={items}
				linked={linked}
				currency={currency}
				sourceDay={sourceDay}
			/>
		</Page>
	);
}
