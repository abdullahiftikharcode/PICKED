import { Chip, EnginePanel, Page, PageIntro, Provenance, Section, SourceLink, Stat, Verdict, domainOf } from "@/components/picked/primitives";
import { withWorkspaceBase } from "@/lib/picked/routes";
import type { Tone } from "@/components/picked/primitives";
import type {
	PickedActionItem,
	PickedBundle,
	PickedFixKit,
	PickedFixKitFile,
	PickedFixKitMenuItem,
} from "@/lib/picked/types";
import { ChevronDown, Download } from "lucide-react";
import Link from "next/link";
import { FileActions, FixKitFiles, HandoffActions } from "./file-actions";
import type { KitFile } from "./file-actions";

/** The pipeline also marks items whose listed price is the smallest size ("from Rs. 855"). */
type MenuItem = PickedFixKitMenuItem & { priceFrom?: boolean };

const MIME: Record<PickedFixKitFile["language"], string> = {
	json: "application/ld+json",
	markdown: "text/plain",
	html: "text/html",
};

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

const SUMMARY_ROW = `flex cursor-pointer list-none items-center justify-between gap-4 rounded-md ${FOCUS} [&::-webkit-details-marker]:hidden`;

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
	return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function formatBytes(bytes: number): string {
	return bytes < 1024 ? `${bytes} B` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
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
	const prices = items.map((i) => i.price).filter((p): p is number => typeof p === "number");
	if (prices.length === 0) return null;
	const low = Math.min(...prices);
	const high = Math.max(...prices);
	return low === high ? money(currency, low) : `${money(currency, low)} to ${count(high)}`;
}

function intro(kit: PickedFixKit, itemCount: number, fixCount: number): string {
	const files = kit.files.length;
	const ready =
		files === 0
			? ""
			: ` ${files === 1 ? "A ready file puts" : `${files} ready files put`} your ${count(itemCount)}-item menu and prices where AI can read them.`;
	if (fixCount > 0) return `${plural(fixCount, "fix", "fixes")}, most important first.${ready}`;
	return ready.trim() || `Olostep read your menu on ${kit.source.domain}.`;
}

function priceTone(withPrices: number, checked: number): Tone {
	if (checked === 0) return "neutral";
	if (withPrices === 0) return "bad";
	return withPrices < checked ? "warn" : "good";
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
						className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[13px] text-gray-800 dark:bg-white/10 dark:text-gray-200"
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

type Crawl = NonNullable<PickedFixKit["ownSite"]["crawl"]>;

/** What Olostep's crawler could reach from the homepage, in the owner's words. */
function crawlSentence(crawl: Crawl, productPages: number): string {
	const start = "Olostep's crawler started at your homepage the way an AI crawler does.";
	if (crawl.pagesCrawled <= 1) {
		const found = crawl.pagesRead === 0 ? "It could not read your homepage" : "It found no links to your menu";
		const reach = productPages > 0 ? `, so it never reached your ${plural(productPages, "product page")}` : "";
		return `${start} ${found}${reach}.`;
	}
	const priced = crawl.pagesWithPrices;
	const show = priced === 0 ? "none show" : `${count(priced)} ${priced === 1 ? "shows" : "show"}`;
	return `Olostep crawled ${plural(crawl.pagesCrawled, "page")} from your homepage the way an AI crawler does; ${show} a price.`;
}

function PriceVerdict({ prices, error }: { prices: number; error?: string }) {
	if (error) return <Verdict tone="warn">Could not read</Verdict>;
	if (prices === 0) return <Verdict tone="bad">No price</Verdict>;
	return <Verdict tone="good">{plural(prices, "price")}</Verdict>;
}

/** One page Olostep read: the link and whether it shows a price. */
function EvidenceRow({ url, prices, error }: { url: string; prices: number; error?: string }) {
	return (
		<li className="flex items-center justify-between gap-4 py-3.5">
			<SourceLink url={url} label={pathLabel(url)} className="min-w-0" />
			<span className="shrink-0" title={error}>
				<PriceVerdict prices={prices} error={error} />
			</span>
		</li>
	);
}

const EVIDENCE_LIST = "divide-y divide-gray-100 border-t border-gray-100 dark:divide-white/10 dark:border-white/10";

function CrawlEvidence({ crawl, productPages }: { crawl: Crawl; productPages: number }) {
	const shown = crawl.pages.slice(0, 5);
	const rest = crawl.pages.slice(5);
	const row = (page: Crawl["pages"][number]) => (
		<EvidenceRow key={page.url} url={page.url} prices={page.pricesVisible} error={page.error} />
	);
	return (
		<div className="mt-7">
			<p className="max-w-[62ch] text-sm leading-relaxed text-gray-700 dark:text-gray-300">
				{crawlSentence(crawl, productPages)}
			</p>
			{shown.length > 0 ? <ul className={`mt-3 ${EVIDENCE_LIST}`}>{shown.map(row)}</ul> : null}
			{rest.length > 0 ? (
				<details className="group border-t border-gray-100 dark:border-white/10">
					<summary className={`${SUMMARY_ROW} min-h-10 py-2 text-[13px] font-medium text-gray-700 dark:text-gray-300`}>
						<span>Show {plural(rest.length, "more page")}</span>
						<Chevron />
					</summary>
					<ul className={EVIDENCE_LIST}>{rest.map(row)}</ul>
				</details>
			) : null}
		</div>
	);
}

function QuickWins({ wins }: { wins: NonNullable<PickedFixKit["quickWins"]> }) {
	return (
		<Section
			title="Do these yourself, no developer needed"
			description="Small changes you can make from your phone, on listings AI already reads."
		>
			<ul className="divide-y divide-gray-100 dark:divide-white/10">
				{wins.map((win) => (
					<li
						key={win.id}
						className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
					>
						<div className="min-w-0 space-y-1">
							<h3 className="text-[15px] font-semibold tracking-tight text-gray-950 dark:text-gray-50">{win.title}</h3>
							<p className="max-w-[68ch] text-sm leading-relaxed text-gray-600 dark:text-gray-400">{win.why}</p>
						</div>
						{win.url ? (
							<SourceLink url={win.url} label="Open listing" className="min-h-9 shrink-0 text-[13px] sm:min-h-0 sm:pt-0.5" />
						) : null}
					</li>
				))}
			</ul>
		</Section>
	);
}

function Handoff({ fileCount, whatsappHref, ownDomain }: { fileCount: number; whatsappHref: string | null; ownDomain: string }) {
	const files = fileCount === 1 ? "the file" : `the ${fileCount} files`;
	return (
		<div className="mb-6 flex flex-col gap-4 border-b border-gray-100 pb-6 sm:rounded-xl sm:border-0 sm:bg-stone-50 sm:p-5 lg:flex-row lg:items-center lg:justify-between dark:border-white/10 sm:dark:bg-white/[0.04]">
			<div className="min-w-0 space-y-1">
				<p className="text-[15px] font-medium text-gray-950 dark:text-gray-50">
					{whatsappHref
						? `Send the message, then send ${files} after it.`
						: `Download ${files} and send them to whoever manages ${ownDomain}.`}
				</p>
				{whatsappHref ? (
					<p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-400">
						WhatsApp opens with the message written for you. Nothing is sent until you press send.
					</p>
				) : null}
			</div>
			<div className="shrink-0">
				<HandoffActions whatsappHref={whatsappHref} />
			</div>
		</div>
	);
}

function FileRow({ file }: { file: PickedFixKitFile }) {
	const lines = file.content.split("\n").length;
	const bytes = new TextEncoder().encode(file.content).length;
	return (
		<li className="py-6 first:pt-1 last:pb-1">
			<div className="min-w-0 space-y-1">
				<h3 className="text-[15px] font-semibold tracking-tight text-gray-950 lg:text-base dark:text-gray-50">{file.title}</h3>
				<p className="max-w-[78ch] text-sm leading-relaxed text-gray-600 lg:text-[15px] dark:text-gray-400">{file.description}</p>
				<p className="flex flex-wrap gap-x-3 pt-0.5 text-[13px] text-gray-500 dark:text-gray-400">
					<span>{file.filename}</span>
					<span>{formatBytes(bytes)}</span>
				</p>
			</div>

			<details className="group mt-3">
				<summary
					className={`${SUMMARY_ROW} -mx-1 min-h-9 w-fit justify-start gap-2 px-1 text-sm font-medium text-gray-700 hover:text-gray-950 dark:text-gray-300 dark:hover:text-white`}
				>
					<span>For your developer</span>
					<Chevron />
				</summary>
				<div className="mt-3 space-y-4 rounded-xl bg-stone-50 p-4 sm:p-5 dark:bg-white/[0.04]">
					<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
						<dl className="min-w-0 space-y-1 text-sm">
							<dt className="text-gray-500 dark:text-gray-400">Where to put it</dt>
							<dd className="max-w-[68ch] leading-relaxed text-gray-800 dark:text-gray-200">
								<Instruction text={file.whereToPut} />
							</dd>
						</dl>
						<FileActions id={file.id} />
					</div>
					<div>
						<p className="mb-2 text-[13px] text-gray-500 dark:text-gray-400">
							{file.filename}, {plural(lines, "line")}
						</p>
						<pre className="max-h-[24rem] overflow-auto rounded-lg bg-white p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-700 ring-1 ring-gray-200/70 ring-inset dark:bg-neutral-950 dark:text-gray-300 dark:ring-white/10">
							{file.content}
						</pre>
					</div>
				</div>
			</details>
		</li>
	);
}

const PRIORITY: Record<PickedActionItem["priority"], { tone: Tone; label: string }> = {
	critical: { tone: "bad", label: "Critical" },
	high: { tone: "warn", label: "High" },
	medium: { tone: "neutral", label: "Medium" },
};

/** The ranked fixes, most important first. The first one links down to the ready files. */
function FixList({ actions, fileCount }: { actions: PickedActionItem[]; fileCount: number }) {
	return (
		<Section title="Fix these first" description="In order of importance, with what PICKED saw and where.">
			<ol className="divide-y divide-gray-100 dark:divide-white/10">
				{actions.map((action, i) => {
					const priority = PRIORITY[action.priority] ?? PRIORITY.medium;
					const sources = [...new Set(action.evidence.map((e) => e.sourceUrl).filter(Boolean))];
					return (
						<li key={action.id} className="py-6 first:pt-1 last:pb-1">
							<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
								<div className="min-w-0 space-y-2">
									<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
										<Verdict tone={priority.tone}>{priority.label}</Verdict>
										<h3 className="text-[17px] leading-snug font-semibold tracking-tight text-gray-950 lg:text-lg dark:text-gray-50">
											{action.title}
										</h3>
										<Chip>{action.noDeveloper ? "No developer needed" : "Needs your developer"}</Chip>
									</div>
									<p className="max-w-[78ch] text-sm leading-relaxed text-gray-600 lg:text-[15px] dark:text-gray-400">{action.reason}</p>
									{action.expectedImpact ? (
										<p className="max-w-[78ch] text-sm leading-relaxed text-gray-800 lg:text-[15px] dark:text-gray-200">
											<span className="text-gray-500 dark:text-gray-400">What it changes: </span>
											{action.expectedImpact}
										</p>
									) : null}
									{sources.length > 0 && !action.selfServeUrl ? (
										<div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
											<span className="text-[13px] text-gray-500 dark:text-gray-400">Seen on</span>
											{sources.map((url) => (
												<SourceLink key={url} url={url} className="min-h-9 text-[13px] sm:min-h-0" />
											))}
										</div>
									) : null}
									{action.selfServeUrl ? (
										<SourceLink
											url={action.selfServeUrl}
											label="Open your listing"
											className="min-h-9 text-[13px] text-gray-950 sm:min-h-0 dark:text-white"
										/>
									) : null}
								</div>
								{i === 0 && fileCount > 0 ? (
									<a
										href="#files"
										className={`inline-flex h-9 w-fit shrink-0 items-center rounded-md bg-gray-950 px-3.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 motion-reduce:transition-none dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200 ${FOCUS}`}
									>
										{fileCount === 1 ? "Get the ready file" : `Get the ${fileCount} ready files`}
									</a>
								) : null}
							</div>
						</li>
					);
				})}
			</ol>
		</Section>
	);
}

/** "Neither shows a price": the product-page check in plain words. */
function productPagesSentence(checked: number, withPrices: number, productPages: number): string {
	if (checked === 0) return "Olostep could not open any of your product pages.";
	const opened =
		productPages > checked
			? `Olostep opened ${count(checked)} of your ${plural(productPages, "product page")}.`
			: `Olostep opened ${plural(checked, "product page")}.`;
	let result: string;
	if (withPrices === 0) {
		result = checked === 1 ? "It shows no price." : checked === 2 ? "Neither shows a price." : "None shows a price.";
	} else if (withPrices === checked) {
		result = checked === 1 ? "It shows a price." : checked === 2 ? "Both show a price." : "All of them show a price.";
	} else {
		result = `Only ${count(withPrices)} ${withPrices === 1 ? "shows" : "show"} a price.`;
	}
	return `${opened} ${result}`;
}

function productPagesValue(checked: number, withPrices: number): string {
	if (checked === 0) return "Unknown";
	if (withPrices === 0) return "None";
	if (withPrices === checked) return checked === 2 ? "Both" : "All";
	return `${count(withPrices)} of ${count(checked)}`;
}

/** The one-page report the owner can open on a phone: download it, or preview it in a new tab. */
function OwnerReport() {
	return (
		<div className="flex flex-col items-start gap-2 sm:items-end">
			<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
				<a
					href="/api/picked/owner-report"
					download
					className={`inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3.5 text-sm font-medium text-gray-800 ring-1 ring-gray-200 transition-colors ring-inset hover:bg-stone-50 hover:text-gray-950 motion-reduce:transition-none dark:bg-white/5 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-white/10 ${FOCUS}`}
				>
					<Download className="size-4" aria-hidden />
					Download the owner's report
				</a>
				<a
					href="/api/picked/owner-report?view=1"
					target="_blank"
					rel="noreferrer"
					className={`inline-flex min-h-9 items-center rounded-sm text-sm font-medium text-gray-700 underline decoration-gray-300 underline-offset-4 hover:text-gray-950 hover:decoration-gray-500 dark:text-gray-300 dark:decoration-gray-600 dark:hover:text-white ${FOCUS}`}
				>
					Preview
				</a>
			</div>
			<p className="max-w-[62ch] text-xs leading-relaxed text-gray-500 sm:text-right dark:text-gray-400">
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
				className={`inline-flex h-9 items-center rounded-md bg-gray-950 px-3.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200 ${FOCUS}`}
			>
				Go to Setup & monitoring
			</Link>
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
	const fixList = actions.length > 0 ? <FixList actions={actions} fileCount={kit?.files.length ?? 0} /> : null;

	if (!kit) {
		return (
			<Page>
				<PageIntro
					eyebrow={isDemo ? "SMASH demo · AI fix kit" : "AI fix kit & action plan"}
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

	const businessName = bundle.business.name;
	const { source, ownSite } = kit;
	const ownUrl = ownSite.url || bundle.business.websiteUrl;
	const ownDomain = domainOf(ownUrl);
	const currency = currencyLabel(kit.files);

	const sections = kit.menu.filter((s) => s.items.length > 0);
	const items: MenuItem[] = sections.flatMap((s) => s.items);
	const priced = items.filter((i) => i.price != null).length;
	const linked = ownSite.itemsLinkedToProductPages ?? items.filter((i) => i.url).length;
	const overallRange = priceRange(items, currency);

	const kitFiles: KitFile[] = kit.files.map((f) => ({
		id: f.id,
		filename: f.filename,
		content: f.content,
		mime: MIME[f.language] ?? "text/plain",
	}));
	const whatsappHref = kit.developerMessage
		? `https://wa.me/?text=${encodeURIComponent(kit.developerMessage)}`
		: null;

	const checkedDay = formatDay(ownSite.crawl?.collectedAt ?? ownSite.checks[ownSite.checks.length - 1]?.collectedAt ?? kit.generatedAt);
	const sourceDay = formatDay(kit.generatedAt);
	const rating =
		source.rating != null
			? `Rated ${source.rating} from ${source.reviews != null ? `${count(source.reviews)}+ ratings` : "its ratings"}`
			: null;
	const quickWins = kit.quickWins ?? [];

	return (
		<Page>
			<PageIntro
				eyebrow={isDemo ? "SMASH demo · AI fix kit" : "AI fix kit & action plan"}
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

			<Section
				title="What AI sees today"
				description={`Olostep mapped ${plural(ownSite.pagesMapped, "page")} on ${ownDomain} and read your ${source.domain} listing the way an AI assistant does.`}
			>
				<div className="grid grid-cols-1 divide-y divide-gray-200/70 lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-white/10">
					<div className="min-w-0 pb-8 lg:pr-10 lg:pb-0">
						<div className="flex items-baseline justify-between gap-4">
							<h3 className="text-[15px] font-semibold text-gray-950 dark:text-gray-50">Your website</h3>
							<SourceLink url={ownUrl} label={ownDomain} className="min-w-0 text-[13px]" />
						</div>
						<div className="mt-4">
							<Stat
								label="Product pages with a price"
								value={productPagesValue(ownSite.productPagesChecked, ownSite.productPagesWithPrices)}
								tone={priceTone(ownSite.productPagesWithPrices, ownSite.productPagesChecked)}
								hint={productPagesSentence(
									ownSite.productPagesChecked,
									ownSite.productPagesWithPrices,
									ownSite.productPages,
								)}
							/>
						</div>
						{ownSite.checks.length > 0 ? (
							<ul className={`mt-5 ${EVIDENCE_LIST}`}>
								{ownSite.checks.map((check) => (
									<EvidenceRow key={check.url} url={check.url} prices={check.pricesVisible} error={check.error} />
								))}
							</ul>
						) : null}
						{ownSite.crawl ? <CrawlEvidence crawl={ownSite.crawl} productPages={ownSite.productPages} /> : null}
					</div>

					<div className="min-w-0 pt-8 lg:pt-0 lg:pl-10">
						<div className="flex items-baseline justify-between gap-4">
							<h3 className="text-[15px] font-semibold text-gray-950 dark:text-gray-50">
								Your {source.domain} listing
							</h3>
							<SourceLink url={source.url} label="Open listing" className="shrink-0 text-[13px]" />
						</div>
						<div className="mt-4">
							<Stat
								label="Menu items with prices"
								value={count(priced)}
								tone={priced > 0 ? "good" : "bad"}
								hint={rating ? `${rating}.` : undefined}
							/>
						</div>
						<ul className={`mt-5 ${EVIDENCE_LIST}`}>
							<EvidenceRow url={source.url} prices={priced} />
						</ul>
					</div>
				</div>
				<div className="mt-6">
					<Provenance>
						Read by Olostep
						{checkedDay ? ` on ${checkedDay}` : ""}
					</Provenance>
				</div>
			</Section>

			<div id="files" className="scroll-mt-6">
				<Section
					title="Your ready files"
					description={`Built from your ${source.domain} listing. Once they are on ${ownDomain}, AI assistants can read every item and price.`}
				>
					{kit.files.length > 0 ? (
						<FixKitFiles files={kitFiles}>
							<Handoff fileCount={kit.files.length} whatsappHref={whatsappHref} ownDomain={ownDomain} />
							<ul className="divide-y divide-gray-100 dark:divide-white/10">
								{kit.files.map((file) => (
									<FileRow key={file.id} file={file} />
								))}
							</ul>
						</FixKitFiles>
					) : (
						<p className="text-sm text-gray-500">The last run did not build any files.</p>
					)}
					{kit.notes.length > 0 ? (
						<div className="mt-6 border-t border-gray-100 pt-5 dark:border-white/10">
							<h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Before you publish</h3>
							<ul className="mt-2 max-w-[75ch] list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-gray-600 marker:text-gray-400 dark:text-gray-400">
								{kit.notes.map((note) => (
									<li key={note}>{note}</li>
								))}
							</ul>
						</div>
					) : null}
				</Section>
			</div>

			<Section>
				<details className="group">
					<summary className={`${SUMMARY_ROW} min-h-11`}>
						<span className="min-w-0 space-y-1">
							<span className="block text-base font-semibold tracking-tight text-gray-950 dark:text-gray-50">
								All {count(items.length)} items and prices
							</span>
							<span className="block max-w-[68ch] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
								{`${businessName}'s own ${source.domain} listing, read by Olostep: ${plural(sections.length, "section")}${overallRange ? `, ${overallRange}` : ""}.`}
							</span>
						</span>
						<Chevron />
					</summary>
					<div className="mt-5">
						{linked > 0 ? (
							<p className="text-sm text-gray-600 dark:text-gray-400">
								{plural(linked, "item")} linked to your own product pages
							</p>
						) : null}
						<div className="mt-3 divide-y divide-gray-200/70 border-t border-gray-200/70 dark:divide-white/10 dark:border-white/10">
							{sections.map((section) => {
								const range = priceRange(section.items, currency);
								return (
									<div key={section.section} className="py-4">
										<h3 className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
											<span className="text-sm font-semibold text-gray-950 dark:text-gray-50">{section.section}</span>
											<span className="text-[13px] font-normal text-gray-500 tabular-nums dark:text-gray-400">
												{range ? `${range}, ` : ""}
												{plural(section.items.length, "item")}
											</span>
										</h3>
										<ul className="mt-1 divide-y divide-gray-100 dark:divide-white/5">
											{section.items.map((item: MenuItem) => {
												const price = itemPrice(item, currency);
												return (
													<li key={`${item.name}-${item.url ?? ""}`} className="space-y-1 py-2.5">
														<div className="flex items-baseline justify-between gap-4">
															<p className="min-w-0 text-sm text-gray-800 dark:text-gray-200">{item.name}</p>
															<span
																className={
																	price
																		? "shrink-0 text-sm font-medium whitespace-nowrap text-gray-900 tabular-nums dark:text-gray-100"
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
																		className="min-h-9 shrink-0 text-[13px] sm:min-h-0"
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
							<Provenance>Read by Olostep /scrapes{sourceDay ? ` on ${sourceDay}` : ""}</Provenance>
						</div>
					</div>
				</details>
			</Section>
		</Page>
	);
}
