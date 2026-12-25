import { AnswerReplay, type ReplayItem } from "./answer-replay";
import type { LandingData } from "./data";
import { ButtonLink, Container } from "./ui";

const WORDMARK =
	"font-display text-[1.25rem] font-semibold tracking-[-0.03em] text-gray-500 sm:text-[1.375rem]";

export function Hero({ data }: { data: LandingData }) {
	const { business } = data;

	// Each replayed answer carries how it was collected (Olostep, or a signed-in browser) for the caption.
	const replay: ReplayItem[] = data.replay.map((ex) => {
		const q = data.questions.find((x) => x.text === ex.question);
		const tile = q
			? data.tiles.find((t) => t.engine === ex.engine && t.queryId === q.id)
			: undefined;
		return { ...ex, collector: tile?.collector ?? null };
	});

	return (
		<section
			id="top"
			aria-labelledby="hero-title"
			className="relative scroll-mt-16 overflow-hidden bg-white pt-12 pb-14 text-gray-950 sm:pt-20 sm:pb-20 lg:pt-24"
		>
			<Container>
				<div className="grid items-center gap-x-14 gap-y-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
					<div>
						<h1
							id="hero-title"
							className="text-balance font-display font-semibold text-[clamp(2.75rem,1.2rem+5.2vw,5.25rem)] leading-[0.95] tracking-[-0.045em]"
						>
							Does AI pick your business?
						</h1>
						<p className="mt-6 max-w-[34rem] text-pretty text-gray-600 text-lg leading-relaxed sm:mt-7 sm:text-xl sm:leading-relaxed lg:text-lg lg:leading-relaxed">
							When a customer asks ChatGPT, Gemini or Perplexity where to eat,
							does the answer name you? PICKED asks them the same questions,
							uses Olostep to read the sites they cite, and tells you what to
							fix.
						</p>
						<div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row">
							<ButtonLink href="/demo/overview">
								See the {business.name} report
							</ButtonLink>
							<ButtonLink href="#demo" variant="secondary">
								Watch the demo
							</ButtonLink>
						</div>
						<p className="mt-6 text-gray-500 text-sm leading-6">
							<span className="font-medium text-gray-700">Real run:</span>{" "}
							{business.name}
							{business.area ? `, ${business.area}` : ""}, {business.city}.
							<span className="block">
								{data.stats.total} AI answers, checked {data.checkedOn}.
							</span>
						</p>
					</div>

					{replay.length > 0 ? (
						<div className="relative">
							<div
								aria-hidden
								className="landing-paper-grid -inset-x-5 -top-12 -bottom-10 sm:-inset-x-12 pointer-events-none absolute [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_80%)]"
							/>
							<AnswerReplay
								examples={replay}
								business={business.name}
								checkedOn={data.checkedOn}
							/>
						</div>
					) : null}
				</div>

				<div className="mt-14 border-stone-200 border-t pt-8 sm:mt-16">
					<dl className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-12">
						<div className="flex flex-wrap items-center gap-x-8 gap-y-2.5">
							<dt className="text-gray-500 text-sm max-sm:w-full">Asks</dt>
							{data.engines.map((e) => (
								<dd key={e.id} className={WORDMARK}>
									{e.label}
								</dd>
							))}
						</div>
						<div className="flex flex-wrap items-center gap-x-8 gap-y-2.5 lg:border-stone-200 lg:border-l lg:pl-12">
							<dt className="text-gray-500 text-sm max-sm:w-full">
								Reads the web with
							</dt>
							<dd className={WORDMARK}>Olostep</dd>
						</div>
					</dl>
				</div>
			</Container>
		</section>
	);
}
