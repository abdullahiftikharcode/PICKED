import type { LandingData } from "./data";
import { Container, Section, SectionHead } from "./ui";

export function DemoVideo({ data }: { data: LandingData }) {
	const name = data.business.name;
	const seen = [
		`The ${data.stats.total} AI answers for ${name}, at a glance`,
		data.rival.name
			? `Why ${data.rival.name} gets picked, with the pages behind it`
			: "Why rivals get picked, with the pages behind it",
		data.actions.length > 0
			? `The ${data.actions.length} fixes and the ready files`
			: "The fixes and the ready files",
		"A customer question asked live through Olostep",
	];
	return (
		<Section id="demo" tone="paper" labelledBy="demo-title">
			<Container>
				<div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-10">
					<SectionHead
						id="demo-title"
						className="lg:col-span-7"
						title={`Watch PICKED check ${name}.`}
						lede={`A 1 minute 44 second walk through the real ${name} run. It includes a customer question asked live through Olostep.`}
					/>
					<div className="lg:col-span-5">
						<h3 className="font-medium text-gray-950 text-sm">
							What you will see
						</h3>
						<ul className="mt-3 divide-y divide-stone-200 border-stone-200 border-y">
							{seen.map((s) => (
								<li
									key={s}
									className="py-3 text-[0.9375rem] text-gray-600 leading-snug"
								>
									{s}
								</li>
							))}
						</ul>
					</div>
				</div>
				<div className="mt-12 overflow-hidden rounded-2xl bg-gray-950 ring-1 ring-stone-200 sm:mt-14">
					<video
						className="block aspect-video h-auto w-full"
						controls
						preload="none"
						playsInline
						width={1280}
						height={720}
						poster="/demo/picked-demo-poster.jpg"
						src="/demo/picked-demo.mp4"
						title={`PICKED demo: checking ${name}`}
						aria-label={`PICKED demo video, 1 minute 44 seconds: checking whether AI apps pick ${name}`}
					>
						<track
							kind="captions"
							src="/demo/picked-demo.vtt"
							srcLang="en"
							label="English"
						/>
						<a href="/demo/picked-demo.mp4" className="text-white underline">
							Download the PICKED demo video
						</a>
					</video>
				</div>
			</Container>
		</Section>
	);
}
