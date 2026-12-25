import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { ClosingCta, SiteFooter } from "./_landing/closing";
import { buildLandingData } from "./_landing/data";
import { DemoVideo } from "./_landing/demo";
import { WhyYouLost } from "./_landing/evidence";
import { Hero } from "./_landing/hero";
import { HowItWorks } from "./_landing/how-it-works";
import { SiteNav } from "./_landing/nav";
import { OlostepBand } from "./_landing/olostep";
import { OwnerKit } from "./_landing/owner-kit";
import { Report } from "./_landing/report";
import "./_landing/landing.css";

export const dynamic = "force-dynamic";

export default async function Home() {
	const data = buildLandingData(loadPickedBundle());
	const sessionUser = await getPickedSession();
	return (
		<div className="landing min-h-svh bg-white text-gray-950">
			<a
				href="#main"
				className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-gray-950 focus:px-4 focus:py-2 focus:text-sm focus:text-white"
			>
				Skip to content
			</a>
			<SiteNav repoUrl={data.repoUrl} signedIn={Boolean(sessionUser)} />
			<main id="main">
				<Hero data={data} />
				<Report data={data} />
				<HowItWorks data={data} />
				<OlostepBand data={data} />
				<WhyYouLost data={data} />
				<OwnerKit data={data} />
				<DemoVideo data={data} />
				<ClosingCta data={data} />
			</main>
			<SiteFooter data={data} />
		</div>
	);
}
