import Link from "next/link";
import type { LandingData } from "./data";
import { ButtonLink, Container, FOCUS, Section, cx } from "./ui";

function listJoin(items: string[]): string {
	if (items.length <= 1) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

export function ClosingCta({ data }: { data: LandingData }) {
	const engines = listJoin(data.engines.map((e) => e.label));
	return (
		<Section
			id="start"
			tone="tint"
			labelledBy="start-title"
			className="sm:py-32"
		>
			<Container>
				<div className="mx-auto max-w-[52rem] text-center">
					<h2
						id="start-title"
						className="text-balance font-display font-semibold text-[2.75rem] leading-[1] tracking-[-0.045em] sm:text-[4.5rem]"
					>
						Find out if AI picks your business.
					</h2>
					<p className="mx-auto mt-6 max-w-[36rem] text-balance text-[1.0625rem] text-gray-600 leading-relaxed sm:text-lg">
						PICKED asks {engines} the questions your customers ask, shows who
						gets picked and why, and tells you what to fix first.
					</p>
					<div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
						<ButtonLink href="/demo/overview">
							See the {data.business.name} report
						</ButtonLink>
						<ButtonLink href="/signup" variant="secondary">
							Run PICKED on your business
						</ButtonLink>
					</div>
				</div>
			</Container>
		</Section>
	);
}

const LINK = cx(
	"inline-flex min-h-11 items-center rounded-sm text-gray-600 transition-colors duration-150 hover:text-gray-950 sm:min-h-0",
	FOCUS,
);

export function SiteFooter({ data }: { data: LandingData }) {
	return (
		<footer className="border-stone-200 border-t bg-white">
			<Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
				<div className="min-w-0">
					<div className="flex items-center gap-2.5">
						<img
							src="/logo.png"
							alt=""
							className="size-6 shrink-0 rounded-md"
						/>
						<span className="font-semibold text-[0.9375rem] text-gray-950 tracking-[-0.01em]">
							PICKED
						</span>
					</div>
					<p className="mt-3 max-w-[34rem] text-pretty text-gray-600 text-sm leading-relaxed">
						Built in 24 hours for Olostep&apos;s Agents at Work hackathon in
						Lahore, December 2026.
					</p>
				</div>
				<nav aria-label="Footer">
					<ul className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
						<li>
							<Link href="/demo/overview" className={LINK}>
								SMASH demo
							</Link>
						</li>
						<li>
							<a
								href={data.repoUrl}
								target="_blank"
								rel="noreferrer"
								className={LINK}
							>
								GitHub
							</a>
						</li>
						<li>
							<a href="#demo" className={LINK}>
								Demo
							</a>
						</li>
					</ul>
				</nav>
			</Container>
		</footer>
	);
}
