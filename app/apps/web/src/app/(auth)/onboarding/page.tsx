import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingClient } from "./_components/onboarding-client";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
	const sessionUser = await getPickedSession();
	if (!sessionUser) {
		redirect("/signup?next=/onboarding");
	}

	const bundle = loadUserBundle(sessionUser);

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
