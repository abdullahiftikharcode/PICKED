import { Suspense } from "react";
import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { OnboardingClient } from "./_components/onboarding-client";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
	const bundle = loadPickedBundle();
	const sessionUser = await getPickedSession();

	return (
		<Suspense fallback={null}>
			<OnboardingClient
				initialBusiness={bundle.business}
				initialPersona={bundle.personas[0] ?? null}
				initialQueries={bundle.queries}
				sessionUser={sessionUser}
			/>
		</Suspense>
	);
}
