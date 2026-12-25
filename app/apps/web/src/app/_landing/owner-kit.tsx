import { FileCode2, FileJson, FileText } from "lucide-react";
import type { LandingData } from "./data";
import { KitReportPreview } from "./kit-report-preview";
import { Container, Section, SectionHead, cx } from "./ui";

const WORDS = [
	"No",
	"One",
	"Two",
	"Three",
	"Four",
	"Five",
	"Six",
	"Seven",
	"Eight",
	"Nine",
	"Ten",
];

function word(n: number): string {
	return WORDS[n] ?? String(n);
}

function titleFor(actions: LandingData["actions"]): string {
	const total = actions.length;
	const easy = actions.filter((a) => a.noDeveloper).length;
	const head = `${word(total)} ${total === 1 ? "fix" : "fixes"}, in order.`;
	if (easy === 0 || total === 0) return head;
	if (easy === total)
		return `${head} ${total === 1 ? "It needs no developer." : "None need a developer."}`;
	return `${head} ${word(easy)} ${easy === 1 ? "needs" : "need"} no developer.`;
}

const PRIORITY: Record<
	LandingData["actions"][number]["priority"],
	{ label: string; dot: string }
> = {
	critical: { label: "Critical", dot: "bg-rose-500" },
	high: { label: "High", dot: "bg-amber-500" },
	medium: { label: "Medium", dot: "bg-gray-400" },
};

function FileIcon({ filename }: { filename: string }) {
	const props = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;
	if (/\.(jsonld|json)$/i.test(filename)) return <FileJson {...props} />;
	if (/\.html?$/i.test(filename)) return <FileCode2 {...props} />;
	return <FileText {...props} />;
}

function Fixes({ data }: { data: LandingData }) {
	const hasFiles = data.files.length > 0;
	return (
		<ol className="divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
			{data.actions.map((a, i) => {
				const p = PRIORITY[a.priority];
				return (
					<li key={a.id} className="flex gap-4 p-5 sm:gap-5 sm:p-6">
						<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-gray-950 text-sm tabular-nums">
							{i + 1}
						</span>
						<div className="min-w-0 flex-1 pt-1">
							<h3 className="text-pretty font-semibold text-[1.0625rem] text-gray-950 leading-snug tracking-[-0.01em]">
								{a.title}
							</h3>
							<div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
								<span className="inline-flex items-center gap-2 text-gray-700">
									<span
										aria-hidden="true"
										className={cx("size-2 rounded-full", p.dot)}
									/>
									<span className="sr-only">Priority: </span>
									{p.label}
								</span>
								{a.noDeveloper ? (
									<span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-[0.8125rem] text-emerald-700 ring-1 ring-emerald-600/15 ring-inset">
										No developer needed
									</span>
								) : hasFiles ? (
									<span className="text-gray-600">
										Needs a developer, files ready below
									</span>
								) : (
									<span className="text-gray-600">Needs a developer</span>
								)}
							</div>
							<p className="mt-2.5 text-pretty text-[0.9375rem] text-gray-600 leading-relaxed">
								{a.impact}
							</p>
						</div>
					</li>
				);
			})}
		</ol>
	);
}

function ReadyFiles({ data }: { data: LandingData }) {
	if (data.files.length === 0) return null;
	return (
		<div className="mt-12">
			<div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
				<h3 className="font-semibold text-gray-950 text-lg tracking-[-0.01em]">
					Ready files
				</h3>
				{data.menu.items > 0 && data.menu.source ? (
					<p className="text-gray-600 text-sm">
						Built from the {data.menu.items} menu items on {data.menu.source}.
					</p>
				) : null}
			</div>
			<ul className="mt-4 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
				{data.files.map((f) => (
					<li key={f.filename} className="flex gap-4 p-5 sm:p-6">
						<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-gray-700">
							<FileIcon filename={f.filename} />
						</span>
						<div className="min-w-0 flex-1">
							<p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
								<span className="font-medium text-gray-950">{f.title}</span>
								<code className="break-all font-mono text-[0.8125rem] text-gray-600">
									{f.filename}
								</code>
							</p>
							<p className="mt-1 text-pretty text-[0.9375rem] text-gray-600 leading-relaxed">
								{f.description}
							</p>
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}

export function OwnerKit({ data }: { data: LandingData }) {
	return (
		<Section id="fixes" tone="tint" labelledBy="fixes-title">
			<Container>
				<SectionHead
					id="fixes-title"
					tone="tint"
					title={titleFor(data.actions)}
					lede="Each fix comes from the evidence above, and the files your website needs are already written."
				/>
				<div className="mt-12 grid gap-14 sm:mt-16 lg:grid-cols-12 lg:gap-10">
					<div className="lg:col-span-7">
						<Fixes data={data} />
						<ReadyFiles data={data} />
					</div>
					<div className="lg:col-span-5">
						<div className="lg:sticky lg:top-24">
							<KitReportPreview
								en={data.report.en}
								ur={data.report.ur}
								date={data.checkedOn}
							/>
							<p className="mx-auto mt-5 max-w-[22rem] text-pretty text-center text-gray-600 text-sm leading-relaxed">
								Every 7 days PICKED asks the AI apps again and sends this to the
								owner on WhatsApp.
							</p>
						</div>
					</div>
				</div>
			</Container>
		</Section>
	);
}
